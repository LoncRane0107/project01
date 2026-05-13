document.addEventListener('DOMContentLoaded', function() {
    const state = {
        contentImage: null,
        styleImage: null,
        selectedPreset: null,
        currentTaskId: null,
        isProcessing: false
    };

    const elements = {
        contentUploadArea: document.getElementById('contentUploadArea'),
        contentInput: document.getElementById('contentInput'),
        contentPreviewContainer: document.getElementById('contentPreviewContainer'),
        contentPreview: document.getElementById('contentPreview'),
        removeContentBtn: document.getElementById('removeContentBtn'),
        contentFileInfo: document.getElementById('contentFileInfo'),
        
        styleUploadArea: document.getElementById('styleUploadArea'),
        styleInput: document.getElementById('styleInput'),
        stylePreviewContainer: document.getElementById('stylePreviewContainer'),
        stylePreview: document.getElementById('stylePreview'),
        removeStyleBtn: document.getElementById('removeStyleBtn'),
        
        presetGallery: document.getElementById('presetGallery'),
        presetGrid: document.getElementById('presetGrid'),
        
        parametersPanel: document.getElementById('parametersPanel'),
        panelHeader: document.getElementById('panelHeader'),
        panelContent: document.getElementById('panelContent'),
        togglePanel: document.getElementById('togglePanel'),
        
        styleWeight: document.getElementById('styleWeight'),
        styleWeightValue: document.getElementById('styleWeightValue'),
        contentWeight: document.getElementById('contentWeight'),
        contentWeightValue: document.getElementById('contentWeightValue'),
        maxSize: document.getElementById('maxSize'),
        maxSizeValue: document.getElementById('maxSizeValue'),
        iterations: document.getElementById('iterations'),
        iterationsValue: document.getElementById('iterationsValue'),
        resetParams: document.getElementById('resetParams'),
        
        startTransfer: document.getElementById('startTransfer'),
        progressSection: document.getElementById('progressSection'),
        progressBar: document.getElementById('progressBar'),
        progressFill: document.getElementById('progressFill'),
        progressText: document.getElementById('progressText'),
        statusText: document.getElementById('statusText'),
        
        resultSection: document.getElementById('resultSection'),
        originalImage: document.getElementById('originalImage'),
        resultImage: document.getElementById('resultImage'),
        comparisonSlider: document.getElementById('comparisonSlider'),
        sliderHandle: document.getElementById('sliderHandle'),
        downloadBtn: document.getElementById('downloadBtn'),
        restartBtn: document.getElementById('restartBtn'),
        
        toastContainer: document.getElementById('toastContainer')
    };

    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icons = {
            success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
            warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
            error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
            info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
        };
        
        toast.innerHTML = `
            <div class="toast-icon">${icons[type] || icons.info}</div>
            <div class="toast-content">
                <p class="toast-message">${message}</p>
            </div>
            <button class="toast-close" aria-label="关闭">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
            </button>
        `;
        
        elements.toastContainer.appendChild(toast);
        
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => hideToast(toast));
        
        setTimeout(() => hideToast(toast), 4000);
    }

    function hideToast(toast) {
        if (!toast || toast.classList.contains('hiding')) return;
        toast.classList.add('hiding');
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }

    function validateFile(file) {
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        const validExtensions = ['.jpg', '.jpeg', '.png'];
        const extension = '.' + file.name.split('.').pop().toLowerCase();
        
        if (!validTypes.includes(file.type) && !validExtensions.includes(extension)) {
            return { valid: false, error: '请上传 JPG 或 PNG 格式的图片' };
        }
        
        if (file.size > 16 * 1024 * 1024) {
            return { valid: false, error: '文件大小不能超过 16MB' };
        }
        
        return { valid: true };
    }

    function handleFileSelect(file, type) {
        const validation = validateFile(file);
        if (!validation.valid) {
            showToast(validation.error, 'error');
            return;
        }
        
        const reader = new FileReader();
        reader.onload = function(e) {
            if (type === 'content') {
                state.contentImage = file;
                elements.contentPreview.src = e.target.result;
                elements.contentPreviewContainer.classList.remove('hidden');
                elements.contentFileInfo.textContent = `${file.name} · ${file.type.split('/')[1].toUpperCase()}`;
                
                const img = new Image();
                img.onload = function() {
                    elements.contentFileInfo.textContent += ` · ${img.width}×${img.height}`;
                };
                img.src = e.target.result;
            } else {
                state.styleImage = file;
                state.selectedPreset = null;
                updatePresetSelection(null);
                elements.stylePreview.src = e.target.result;
                elements.stylePreviewContainer.classList.remove('hidden');
            }
            
            checkStartButton();
        };
        reader.readAsDataURL(file);
    }

    function setupUploadArea(uploadArea, input, type) {
        uploadArea.addEventListener('click', (e) => {
            if (!e.target.closest('.preview-container')) {
                input.click();
            }
        });
        
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });
        
        uploadArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
        });
        
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                handleFileSelect(files[0], type);
            }
        });
        
        input.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                handleFileSelect(e.target.files[0], type);
            }
        });
    }

    setupUploadArea(elements.contentUploadArea, elements.contentInput, 'content');
    setupUploadArea(elements.styleUploadArea, elements.styleInput, 'style');

    elements.removeContentBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.contentImage = null;
        elements.contentPreviewContainer.classList.add('hidden');
        elements.contentPreview.src = '';
        elements.contentFileInfo.textContent = '';
        elements.contentInput.value = '';
        checkStartButton();
    });

    elements.removeStyleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        state.styleImage = null;
        state.selectedPreset = null;
        elements.stylePreviewContainer.classList.add('hidden');
        elements.stylePreview.src = '';
        elements.styleInput.value = '';
        updatePresetSelection(null);
        checkStartButton();
    });

    async function loadPresets() {
        try {
            const response = await fetch('/api/presets');
            const presets = await response.json();
            
            elements.presetGrid.innerHTML = '';
            
            presets.forEach((preset, index) => {
                const item = document.createElement('div');
                item.className = 'preset-item';
                item.dataset.name = preset.name;
                item.innerHTML = `
                    <img src="${preset.url}" alt="${preset.name}">
                    <span class="preset-name">${preset.name}</span>
                `;
                item.style.animationDelay = `${index * 50}ms`;
                
                item.addEventListener('click', () => selectPreset(preset));
                elements.presetGrid.appendChild(item);
            });
            
            if (presets.length === 0) {
                elements.presetGallery.querySelector('.preset-title').textContent += '（暂无预设）';
            }
        } catch (error) {
            console.error('加载预设失败:', error);
        }
    }

    function selectPreset(preset) {
        state.selectedPreset = preset;
        state.styleImage = null;
        
        fetch(preset.url)
            .then(response => response.blob())
            .then(blob => {
                const url = URL.createObjectURL(blob);
                elements.stylePreview.src = url;
                elements.stylePreviewContainer.classList.remove('hidden');
                elements.styleInput.value = '';
                updatePresetSelection(preset.name);
                checkStartButton();
            })
            .catch(error => {
                console.error('加载预设图片失败:', error);
                showToast('加载预设风格失败', 'error');
            });
    }

    function updatePresetSelection(selectedName) {
        const items = elements.presetGrid.querySelectorAll('.preset-item');
        items.forEach(item => {
            if (item.dataset.name === selectedName) {
                item.classList.add('selected');
            } else {
                item.classList.remove('selected');
            }
        });
    }

    let isPanelCollapsed = false;

    elements.panelHeader.addEventListener('click', () => {
        isPanelCollapsed = !isPanelCollapsed;
        elements.panelContent.classList.toggle('collapsed', isPanelCollapsed);
        elements.togglePanel.querySelector('.icon-chevron-up').classList.toggle('hidden', isPanelCollapsed);
        elements.togglePanel.querySelector('.icon-chevron-down').classList.toggle('hidden', !isPanelCollapsed);
    });

    elements.styleWeight.addEventListener('input', (e) => {
        const value = parseInt(e.target.value);
        elements.styleWeightValue.textContent = value.toLocaleString();
    });

    elements.contentWeight.addEventListener('input', (e) => {
        elements.contentWeightValue.textContent = parseFloat(e.target.value).toFixed(1);
    });

    elements.maxSize.addEventListener('change', (e) => {
        elements.maxSizeValue.textContent = e.target.value + 'px';
    });

    elements.iterations.addEventListener('input', (e) => {
        elements.iterationsValue.textContent = e.target.value;
    });

    elements.resetParams.addEventListener('click', () => {
        elements.styleWeight.value = 100000;
        elements.styleWeightValue.textContent = '100000';
        elements.contentWeight.value = 1;
        elements.contentWeightValue.textContent = '1';
        elements.maxSize.value = 512;
        elements.maxSizeValue.textContent = '512px';
        elements.iterations.value = 300;
        elements.iterationsValue.textContent = '300';
        showToast('参数已恢复默认值', 'success');
    });

    function checkStartButton() {
        const hasContent = state.contentImage !== null;
        const hasStyle = state.styleImage !== null || state.selectedPreset !== null;
        elements.startTransfer.disabled = !(hasContent && hasStyle) || state.isProcessing;
    }

    async function startTransfer() {
        if (!state.contentImage || (!state.styleImage && !state.selectedPreset)) {
            showToast('请先上传内容图和风格图', 'warning');
            return;
        }
        
        state.isProcessing = true;
        elements.startTransfer.disabled = true;
        elements.progressSection.classList.remove('hidden');
        elements.resultSection.classList.add('hidden');
        
        updateProgress(0, '正在准备...');
        
        const formData = new FormData();
        formData.append('content_image', state.contentImage);
        
        if (state.selectedPreset) {
            try {
                const response = await fetch(state.selectedPreset.url);
                const blob = await response.blob();
                const file = new File([blob], `${state.selectedPreset.name}.png`, { type: 'image/png' });
                formData.append('style_image', file);
            } catch (error) {
                showToast('加载预设风格失败', 'error');
                resetState();
                return;
            }
        } else {
            formData.append('style_image', state.styleImage);
        }
        
        formData.append('style_weight', elements.styleWeight.value);
        formData.append('content_weight', elements.contentWeight.value);
        formData.append('max_size', elements.maxSize.value);
        formData.append('iterations', elements.iterations.value);
        
        try {
            const response = await fetch('/api/transfer', {
                method: 'POST',
                body: formData
            });
            
            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || '启动迁移任务失败');
            }
            
            const data = await response.json();
            state.currentTaskId = data.task_id;
            
            pollProgress();
            
        } catch (error) {
            console.error('启动迁移失败:', error);
            showToast(error.message || '启动迁移失败，请重试', 'error');
            resetState();
        }
    }

    async function pollProgress() {
        if (!state.currentTaskId) return;
        
        try {
            const response = await fetch(`/api/progress?task_id=${state.currentTaskId}`);
            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error);
            }
            
            const progress = Math.round(data.progress * 100);
            const statusMap = {
                'loading_model': '正在加载模型...',
                'extracting': '正在提取特征...',
                'optimizing': '正在迭代优化...',
                'done': '迁移完成！',
                'error': '迁移失败'
            };
            
            updateProgress(progress, statusMap[data.status] || '处理中...');
            
            if (data.status === 'done') {
                await showResult();
                return;
            } else if (data.status === 'error') {
                const errorMsg = data.error || '迁移过程中发生错误';
                throw new Error(errorMsg);
            } else {
                setTimeout(pollProgress, 500);
            }
            
        } catch (error) {
            console.error('查询进度失败:', error);
            const userFriendlyError = getFriendlyErrorMessage(error.message);
            showToast(userFriendlyError, 'error');
            resetState();
        }
    }

    function getFriendlyErrorMessage(technicalError) {
        if (technicalError.includes('CUDA out of memory')) {
            return '显存不足！请尝试：1) 减小图像尺寸到256px；2) 减少迭代次数到100-200次';
        } else if (technicalError.includes('RuntimeError') || technicalError.includes('device')) {
            return '设备错误！请检查GPU/CPU配置，或尝试使用更小的图像尺寸';
        } else if (technicalError.includes('FileNotFoundError') || technicalError.includes('No such file')) {
            return '文件丢失！请重新上传图片后重试';
        } else if (technicalError.includes('PIL') || technicalError.includes('image') || technicalError.includes('decode')) {
            return '图片格式错误！请确保上传的是有效的JPG或PNG图片';
        } else if (technicalError.includes('memory')) {
            return '内存不足！请尝试减小图像尺寸或关闭其他程序释放内存';
        } else if (technicalError.length > 100) {
            return '处理失败（技术详情已输出到控制台）';
        } else {
            return `处理失败: ${technicalError}`;
        }
    }

    function updateProgress(percent, status) {
        const targetPercent = Math.min(Math.max(percent, 0), 100);
        
        animateValue(elements.progressText, parseInt(elements.progressText.textContent) || 0, targetPercent, 300);
        elements.progressFill.style.width = targetPercent + '%';
        elements.statusText.textContent = status;
    }

    function animateValue(element, start, end, duration) {
        const range = end - start;
        const startTime = performance.now();
        
        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            const current = Math.round(start + range * easeProgress);
            element.textContent = current + '%';
            
            if (progress < 1) {
                requestAnimationFrame(update);
            }
        }
        
        requestAnimationFrame(update);
    }

    async function showResult() {
        try {
            const response = await fetch(`/api/result?task_id=${state.currentTaskId}`);
            
            if (!response.ok) {
                throw new Error('获取结果失败');
            }
            
            const blob = await response.blob();
            const resultUrl = URL.createObjectURL(blob);
            
            elements.resultImage.src = resultUrl;
            elements.resultImage.style.filter = 'blur(10px)';
            elements.resultImage.style.opacity = '0';
            
            setTimeout(() => {
                elements.resultImage.style.transition = 'filter 0.8s ease, opacity 0.8s ease';
                elements.resultImage.style.filter = 'blur(0)';
                elements.resultImage.style.opacity = '1';
            }, 100);
            
            if (state.contentImage) {
                const contentReader = new FileReader();
                contentReader.onload = function(e) {
                    elements.originalImage.src = e.target.result;
                };
                contentReader.readAsDataURL(state.contentImage);
            }
            
            elements.resultSection.classList.remove('hidden');
            elements.resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            
            setupComparisonSlider();
            
            showToast('风格迁移完成！', 'success');
            resetState();
            
        } catch (error) {
            console.error('显示结果失败:', error);
            showToast('获取结果图像失败', 'error');
            resetState();
        }
    }

    function setupComparisonSlider() {
        const slider = elements.comparisonSlider;
        const handle = elements.sliderHandle;
        const overlay = elements.comparisonOverlay;
        let isDragging = false;
        
        function updateSliderPosition(x) {
            const rect = slider.getBoundingClientRect();
            let position = (x - rect.left) / rect.width;
            position = Math.max(0, Math.min(1, position));
            
            handle.style.left = (position * 100) + '%';
            overlay.style.width = (position * 100) + '%';
        }
        
        handle.addEventListener('mousedown', (e) => {
            isDragging = true;
            e.preventDefault();
        });
        
        handle.addEventListener('touchstart', (e) => {
            isDragging = true;
            e.preventDefault();
        });
        
        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            updateSliderPosition(e.clientX);
        });
        
        document.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            updateSliderPosition(e.touches[0].clientX);
        });
        
        document.addEventListener('mouseup', () => {
            isDragging = false;
        });
        
        document.addEventListener('touchend', () => {
            isDragging = false;
        });
        
        slider.addEventListener('click', (e) => {
            updateSliderPosition(e.clientX);
        });
    }

    elements.downloadBtn.addEventListener('click', () => {
        if (elements.resultImage.src) {
            const link = document.createElement('a');
            link.download = `style_transfer_${Date.now()}.png`;
            link.href = elements.resultImage.src;
            link.click();
            showToast('图片下载已开始', 'success');
        }
    });

    elements.restartBtn.addEventListener('click', () => {
        resetToInitialState();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    elements.startTransfer.addEventListener('click', startTransfer);

    function resetState() {
        state.isProcessing = false;
        state.currentTaskId = null;
        checkStartButton();
    }

    function resetToInitialState() {
        state.contentImage = null;
        state.styleImage = null;
        state.selectedPreset = null;
        state.isProcessing = false;
        state.currentTaskId = null;
        
        elements.contentPreviewContainer.classList.add('hidden');
        elements.contentPreview.src = '';
        elements.contentFileInfo.textContent = '';
        elements.contentInput.value = '';
        
        elements.stylePreviewContainer.classList.add('hidden');
        elements.stylePreview.src = '';
        elements.styleInput.value = '';
        
        updatePresetSelection(null);
        
        elements.progressSection.classList.add('hidden');
        elements.progressFill.style.width = '0%';
        elements.progressText.textContent = '0%';
        elements.statusText.textContent = '准备中...';
        
        elements.resultSection.classList.add('hidden');
        elements.originalImage.src = '';
        elements.resultImage.src = '';
        
        checkStartButton();
    }

    loadPresets();
    checkStartButton();

    console.log('Neural Style Transfer System initialized successfully!');
});
