from PIL import Image, ImageDraw, ImageFilter
import os
import random
import math

def create_oil_painting_style(size=256):
    img = Image.new('RGB', (size, size), (245, 235, 220))
    draw = ImageDraw.Draw(img)
    
    colors = [
        (180, 120, 80), (200, 150, 100), (160, 90, 60),
        (220, 180, 140), (190, 130, 85), (170, 105, 70),
        (205, 165, 125), (175, 115, 75), (195, 145, 95)
    ]
    
    for _ in range(800):
        x = random.randint(0, size-1)
        y = random.randint(0, size-1)
        r = random.randint(15, 40)
        color = random.choice(colors)
        draw.ellipse([x-r, y-r, x+r, y+r], fill=color)
    
    img = img.filter(ImageFilter.GaussianBlur(radius=2))
    return img

def create_watercolor_style(size=256):
    img = Image.new('RGB', (size, size), (250, 248, 245))
    draw = ImageDraw.Draw(img)
    
    base_colors = [
        (135, 190, 220), (170, 210, 185), (230, 200, 180),
        (200, 180, 210), (180, 215, 225), (220, 195, 200)
    ]
    
    for _ in range(600):
        x = random.randint(-50, size+50)
        y = random.randint(-50, size+50)
        r = random.randint(30, 80)
        color = random.choice(base_colors)
        
        overlay = Image.new('RGBA', (size, size), (*color, 60))
        overlay_draw = ImageDraw.Draw(overlay)
        overlay_draw.ellipse([x-r, y-r, x+r, y+r], fill=(*color, 40))
        img.paste(Image.alpha_composite(img.convert('RGBA'), overlay).convert('RGB'), (0, 0))
    
    return img

def create_sketch_style(size=256):
    img = Image.new('RGB', (size, size), (255, 253, 250))
    draw = ImageDraw.Draw(img)
    
    for _ in range(300):
        x1 = random.randint(0, size-1)
        y1 = random.randint(0, size-1)
        length = random.randint(20, 100)
        angle = random.uniform(0, 2 * math.pi)
        x2 = x1 + int(length * math.cos(angle))
        y2 = y1 + int(length * math.sin(angle))
        gray = random.randint(60, 140)
        color = (gray, gray, gray)
        width = random.randint(1, 3)
        draw.line([(x1, y1), (x2, y2)], fill=color, width=width)
    
    for _ in range(500):
        x = random.randint(5, size-5)
        y = random.randint(5, size-5)
        intensity = random.randint(30, 80)
        for dx in range(-2, 3):
            for dy in range(-2, 3):
                if 0 <= x+dx < size and 0 <= y+dy < size:
                    current = img.getpixel((x+dx, y+dy))
                    new_val = max(0, min(255, current[0] - intensity // 4))
                    draw.point((x+dx, y+dy), fill=(new_val, new_val, new_val))
    
    return img

def create_ukiyoe_style(size=256):
    img = Image.new('RGB', (size, size), (240, 235, 228))
    draw = ImageDraw.Draw(img)
    
    draw.rectangle([0, 0, size, int(size*0.35)], fill=(200, 55, 55))
    draw.rectangle([0, int(size*0.65), size, size], fill=(45, 85, 130))
    
    wave_colors = [(220, 225, 235), (200, 210, 225), (180, 195, 215)]
    for i in range(int(size*0.35), int(size*0.65), 8):
        offset = int(15 * math.sin(i / 20))
        color = random.choice(wave_colors)
        for j in range(size):
            wave_y = i + int(5 * math.sin(j / 15 + i / 25))
            if 0 <= wave_y < size:
                draw.point((j, wave_y), fill=color)
    
    sun_x, sun_y = size // 2, int(size * 0.22)
    for r in range(40, 5, -3):
        orange_factor = (40 - r) / 35
        color = (int(255 * (1-orange_factor*0.3)), 
                int(180 * (1-orange_factor*0.5)), 
                int(50 + 100 * orange_factor))
        draw.ellipse([sun_x-r, sun_y-r, sun_x+r, sun_y+r], fill=color)
    
    return img

def create_van_gogh_starry_night(size=256):
    img = Image.new('RGB', (size, size), (25, 28, 45))
    draw = ImageDraw.Draw(img)
    
    for _ in range(400):
        x = random.randint(0, size-1)
        y = random.randint(0, int(size*0.7))
        length = random.randint(15, 50)
        angle = random.uniform(-0.3, 0.3)
        color = random.choice([
            (255, 245, 150), (255, 220, 100), (200, 180, 255),
            (180, 160, 230), (255, 200, 120), (220, 200, 140)
        ])
        
        points = []
        for i in range(10):
            px = x + int(i * length / 10 * math.cos(angle))
            py = y + int(i * length / 10 * math.sin(angle)) + int(3 * math.sin(i / 2))
            points.append((px, py))
        
        if len(points) >= 2:
            draw.line(points, fill=color, width=random.randint(2, 4))
    
    star_positions = [(size//4, size//5), (3*size//4, size//6), (size//2, size//4)]
    for sx, sy in star_positions:
        for r in range(20, 3, -2):
            brightness = (20 - r) / 17
            color = (int(255 * brightness), int(255 * brightness), int(200 * brightness))
            draw.ellipse([sx-r, sy-r, sx+r, sy+r], fill=color)
    
    draw.rectangle([0, int(size*0.7), size, size], fill=(15, 18, 30))
    
    hill_colors = [(25, 35, 50), (30, 40, 55), (20, 30, 45)]
    for i, base_y in enumerate(range(int(size*0.7), size, 12)):
        color = hill_colors[i % len(hill_colors)]
        points = [(0, base_y)]
        for x in range(0, size+20, 20):
            y = base_y + int(20 * math.sin(x / 30 + i))
            points.append((x, y))
        points.append((size, size))
        points.append((0, size))
        draw.polygon(points, fill=color)
    
    return img

def create_impressionism_style(size=256):
    img = Image.new('RGB', (size, size), (220, 230, 240))
    draw = ImageDraw.Draw(img)
    
    palette = [
        (100, 160, 210), (140, 190, 220), (180, 210, 235),
        (160, 200, 160), (190, 220, 180), (220, 200, 170),
        (240, 220, 190), (210, 180, 160), (170, 140, 130)
    ]
    
    for _ in range(1200):
        x = random.randint(0, size-1)
        y = random.randint(0, size-1)
        size_var = random.randint(8, 20)
        color = random.choice(palette)
        
        for i in range(5):
            ox = x + random.randint(-size_var//2, size_var//2)
            oy = y + random.randint(-size_var//2, size_var//2)
            draw.ellipse([ox-3, oy-3, ox+3, oy+3], fill=color)
    
    img = img.filter(ImageFilter.GaussianBlur(radius=1))
    return img

def main():
    output_dir = 'static/images/styles'
    os.makedirs(output_dir, exist_ok=True)
    
    styles = {
        'oil_painting': ('油画风格', create_oil_painting_style),
        'watercolor': ('水彩风格', create_watercolor_style),
        'sketch': ('素描风格', create_sketch_style),
        'ukiyoe': ('浮世绘风格', create_ukiyoe_style),
        'van_gogh': ('梵高星夜', create_van_gogh_starry_night),
        'impressionism': ('印象派风格', create_impressionism_style)
    }
    
    print('正在生成预设风格图片...')
    
    for filename, (name, generator) in styles.items():
        print(f'  生成: {name} ({filename}.png)')
        img = generator()
        filepath = os.path.join(output_dir, f'{filename}.png')
        img.save(filepath, 'PNG')
        print(f'    [OK] Saved to {filepath}')
    
    print('\n[OK] All preset style images generated!')
    print(f'  Total: {len(styles)} styles')

if __name__ == '__main__':
    main()
