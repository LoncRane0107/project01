import os
import uuid
import time
import threading
from flask import Flask, request, jsonify, send_file, render_template
from PIL import Image
import numpy as np
import torch
import torch.nn as nn
import torch.optim as optim
from torchvision import transforms, models
from io import BytesIO

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

tasks = {}
device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

class VGG19FeatureExtractor(nn.Module):
    def __init__(self):
        super().__init__()
        vgg = models.vgg19(weights=models.VGG19_Weights.IMAGENET1K_V1)
        self.features = vgg.features
        for param in self.features.parameters():
            param.requires_grad = False
        
        self.layer_names = ['conv1_1', 'conv2_1', 'conv3_1', 'conv4_1', 'conv5_1', 'conv4_2']
        self.target_layers = {0: 'conv1_1', 5: 'conv2_1', 10: 'conv3_1', 
                             19: 'conv4_1', 21: 'conv4_2', 28: 'conv5_1'}
    
    def forward(self, x):
        features = {}
        for i, layer in enumerate(self.features):
            x = layer(x)
            if i in self.target_layers:
                features[self.target_layers[i]] = x
        return features

def gram_matrix(tensor):
    _, c, h, w = tensor.size()
    tensor = tensor.view(c, h * w)
    gram = torch.mm(tensor, tensor.t())
    return gram

def load_image(image_path, max_size=512):
    image = Image.open(image_path).convert('RGB')
    size = max_size
    aspect = image.size[0] / image.size[1]
    if aspect > 1:
        new_size = (size, int(size / aspect))
    else:
        new_size = (int(size * aspect), size)
    
    transform = transforms.Compose([
        transforms.Resize(new_size),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    ])
    
    return transform(image).unsqueeze(0)

def tensor_to_image(tensor):
    image = tensor.cpu().clone().detach().squeeze(0)
    image = image * torch.tensor([0.229, 0.224, 0.225]).view(3, 1, 1)
    image = image + torch.tensor([0.485, 0.456, 0.406]).view(3, 1, 1)
    image = image.clamp(0, 1)
    return transforms.ToPILImage()(image)

extractor = None

def get_extractor():
    global extractor
    if extractor is None:
        extractor = VGG19FeatureExtractor().to(device)
    return extractor

def style_transfer_task(task_id, content_path, style_path, style_weight, content_weight, max_size, iterations):
    try:
        app.logger.info(f'Starting task {task_id}: content={content_path}, style={style_path}')
        
        tasks[task_id]['status'] = 'loading_model'
        tasks[task_id]['progress'] = 0.05
        
        model = get_extractor()
        app.logger.info(f'Model loaded successfully for task {task_id}')
        
        tasks[task_id]['status'] = 'extracting'
        tasks[task_id]['progress'] = 0.15
        
        app.logger.info(f'Loading images for task {task_id}, max_size={max_size}')
        content_image = load_image(content_path, max_size).to(device)
        style_image = load_image(style_path, max_size).to(device)
        app.logger.info(f'Images loaded: content={content_image.shape}, style={style_image.shape}')
        
        target = content_image.clone().requires_grad_(True).to(device)
        app.logger.info(f'Target initialized: shape={target.shape}, requires_grad={target.requires_grad}')
        
        assert target.shape[1] == 3, f"Target must have 3 channels (RGB), got {target.shape[1]} channels"
        
        content_features = model(content_image)
        style_features = model(style_image)
        
        app.logger.info(f'Content features extracted: {list(content_features.keys())}')
        app.logger.info(f'Style features extracted: {list(style_features.keys())}')
        
        content_target = content_features['conv4_2']
        style_grams = {layer: gram_matrix(style_features[layer]) 
                       for layer in ['conv1_1', 'conv2_1', 'conv3_1', 'conv4_1', 'conv5_1']}
        
        tasks[task_id]['status'] = 'optimizing'
        tasks[task_id]['progress'] = 0.20
        
        optimizer = optim.Adam([target], lr=0.003)
        
        for i in range(iterations):
            optimizer.zero_grad()
            
            if i % 50 == 0:
                app.logger.debug(f'Iteration {i}: target shape={target.shape}, '
                               f'min={target.min().item():.4f}, max={target.max().item():.4f}')
                assert target.shape[1] == 3, f"Iteration {i}: Target has {target.shape[1]} channels, expected 3"
            
            target_features = model(target)
            
            content_loss = torch.mean((target_features['conv4_2'] - content_target) ** 2)
            
            style_loss = 0
            for layer in ['conv1_1', 'conv2_1', 'conv3_1', 'conv4_1', 'conv5_1']:
                target_feature = target_features[layer]
                target_gram = gram_matrix(target_feature)
                style_gram = style_grams[layer]
                layer_style_loss = torch.mean((target_gram - style_gram) ** 2)
                style_loss += layer_style_loss
            
            total_loss = content_weight * content_loss + style_weight * style_loss
            total_loss.backward()
            optimizer.step()
            
            with torch.no_grad():
                target.clamp_(0, 1)
            
            progress = 0.20 + (i / iterations) * 0.75
            tasks[task_id]['progress'] = progress
        
        app.logger.info(f'Optimization completed. Final target shape: {target.shape}')
        assert target.shape[1] == 3, f"Final target has {target.shape[1]} channels, expected 3"
        
        result_image = tensor_to_image(target)
        result_path = os.path.join(app.config['UPLOAD_FOLDER'], f'{task_id}_result.png')
        result_image.save(result_path, 'PNG')
        
        tasks[task_id]['status'] = 'done'
        tasks[task_id]['progress'] = 1.0
        tasks[task_id]['result_path'] = result_path
        
        app.logger.info(f'Task {task_id} completed successfully, result saved to {result_path}')
        
    except Exception as e:
        error_msg = str(e)
        app.logger.error(f'Task {task_id} failed with error: {error_msg}', exc_info=True)
        
        tasks[task_id]['status'] = 'error'
        tasks[task_id]['error'] = error_msg
        tasks[task_id]['progress'] = 0

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/transfer', methods=['POST'])
def start_transfer():
    if 'content_image' not in request.files or 'style_image' not in request.files:
        return jsonify({'error': 'Missing images'}), 400
    
    content_file = request.files['content_image']
    style_file = request.files['style_image']
    
    if not content_file.filename or not style_file.filename:
        return jsonify({'error': 'No selected file'}), 400
    
    task_id = str(uuid.uuid4())
    
    content_ext = os.path.splitext(content_file.filename)[1].lower()
    style_ext = os.path.splitext(style_file.filename)[1].lower()
    
    if content_ext not in ['.jpg', '.jpeg', '.png'] or style_ext not in ['.jpg', '.jpeg', '.png']:
        return jsonify({'error': 'Invalid file format'}), 400
    
    content_filename = f'{task_id}_content{content_ext}'
    style_filename = f'{task_id}_style{style_ext}'
    
    content_path = os.path.join(app.config['UPLOAD_FOLDER'], content_filename)
    style_path = os.path.join(app.config['UPLOAD_FOLDER'], style_filename)
    
    content_file.save(content_path)
    style_file.save(style_path)
    
    try:
        with Image.open(content_path) as img:
            img.verify()
        with Image.open(style_path) as img:
            img.verify()
        app.logger.info(f'Files verified successfully for task {task_id}')
    except Exception as e:
        app.logger.error(f'Invalid image file: {str(e)}')
        if os.path.exists(content_path):
            os.remove(content_path)
        if os.path.exists(style_path):
            os.remove(style_path)
        return jsonify({'error': f'图片文件损坏或格式不支持: {str(e)}'}), 400
    
    style_weight = float(request.form.get('style_weight', 100000))
    content_weight = float(request.form.get('content_weight', 1))
    max_size = int(request.form.get('max_size', 512))
    iterations = int(request.form.get('iterations', 300))
    
    tasks[task_id] = {
        'status': 'pending',
        'progress': 0,
        'start_time': time.time(),
        'content_path': content_path,
        'style_path': style_path
    }
    
    thread = threading.Thread(target=style_transfer_task, 
                             args=(task_id, content_path, style_path, 
                                   style_weight, content_weight, max_size, iterations))
    thread.start()
    
    return jsonify({'task_id': task_id})

@app.route('/api/progress')
def get_progress():
    task_id = request.args.get('task_id')
    if not task_id or task_id not in tasks:
        return jsonify({'error': 'Invalid task ID'}), 404
    
    task = tasks[task_id]
    response_data = {
        'progress': task.get('progress', 0),
        'status': task.get('status', 'unknown')
    }
    
    if task.get('status') == 'error':
        response_data['error'] = task.get('error', 'Unknown error occurred')
        app.logger.error(f'Task {task_id} failed: {task.get("error")}')
    
    return jsonify(response_data)

@app.route('/api/result')
def get_result():
    task_id = request.args.get('task_id')
    if not task_id or task_id not in tasks:
        return jsonify({'error': 'Invalid task ID'}), 404
    
    task = tasks[task_id]
    if task.get('status') != 'done':
        return jsonify({'error': 'Task not completed'}), 400
    
    result_path = task.get('result_path')
    if not result_path or not os.path.exists(result_path):
        return jsonify({'error': 'Result not found'}), 404
    
    return send_file(result_path, mimetype='image/png')

@app.route('/api/presets')
def get_presets():
    presets_dir = os.path.join('static', 'images', 'styles')
    presets = []
    if os.path.exists(presets_dir):
        for filename in os.listdir(presets_dir):
            if filename.lower().endswith(('.png', '.jpg', '.jpeg')):
                name = os.path.splitext(filename)[0]
                presets.append({
                    'name': name,
                    'url': f'/static/images/styles/{filename}'
                })
    return jsonify(presets)

def cleanup_old_files():
    current_time = time.time()
    for task_id, task in list(tasks.items()):
        if current_time - task.get('start_time', 0) > 600:
            for path_key in ['content_path', 'style_path', 'result_path']:
                path = task.get(path_key)
                if path and os.path.exists(path):
                    try:
                        os.remove(path)
                    except:
                        pass
            del tasks[task_id]

if __name__ == '__main__':
    app.run(debug=True, port=5000)
