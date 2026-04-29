// 二维码识别工具
class QRCodeScanner {
    constructor() {
        this.canvas = document.getElementById('previewCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.placeholder = document.getElementById('placeholder');
        this.resultContainer = document.getElementById('resultContainer');
        this.noResult = document.getElementById('noResult');
        
        this.initEventListeners();
    }
    
    // 初始化事件监听器
    initEventListeners() {
        // 剪贴板按钮
        document.getElementById('pasteBtn').addEventListener('click', () => {
            this.readFromClipboard();
        });
        
        // 文件上传
        document.getElementById('fileInput').addEventListener('change', (e) => {
            this.handleFileUpload(e);
        });
        
        // 键盘快捷键 - Ctrl+V
        document.addEventListener('paste', (e) => {
            this.handlePasteEvent(e);
        });
    }
    
    // 从剪贴板读取图片
    async readFromClipboard() {
        try {
            const items = await navigator.clipboard.read();
            
            for (const item of items) {
                for (const type of item.types) {
                    if (type.startsWith('image/')) {
                        const blob = await item.getType(type);
                        this.processImage(blob);
                        return;
                    }
                }
            }
            
            this.showError('剪贴板中没有找到图片');
        } catch (error) {
            console.error('读取剪贴板失败:', error);
            this.showError('无法读取剪贴板，请确保浏览器权限已开启');
        }
    }
    
    // 处理粘贴事件
    handlePasteEvent(e) {
        const items = e.clipboardData.items;
        
        for (const item of items) {
            if (item.type.indexOf('image') !== -1) {
                const blob = item.getAsFile();
                this.processImage(blob);
                e.preventDefault();
                return;
            }
        }
    }
    
    // 处理文件上传
    handleFileUpload(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        if (!file.type.startsWith('image/')) {
            this.showError('请选择有效的图片文件');
            return;
        }
        
        this.processImage(file);
        e.target.value = '';
    }
    
    // 处理图片
    processImage(blob) {
        this.clearResult();
        
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                this.displayImage(img);
                this.scanQRCode(img);
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(blob);
    }
    
    // 显示图片到画布
    displayImage(img) {
        this.placeholder.style.display = 'none';
        this.canvas.style.display = 'block';
        
        // 设置画布大小
        this.canvas.width = img.width;
        this.canvas.height = img.height;
        
        // 绘制图片
        this.ctx.drawImage(img, 0, 0);
    }
    
    // 扫描二维码
    scanQRCode(img) {
        // 获取图像数据
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        tempCanvas.width = img.width;
        tempCanvas.height = img.height;
        tempCtx.drawImage(img, 0, 0);
        
        // 尝试直接识别
        let code = this.tryDecode(tempCanvas);
        
        // 如果直接识别失败，尝试几何校正后再识别
        if (!code) {
            code = this.tryWithGeometricCorrection(tempCanvas);
        }
        
        // 显示结果
        if (code) {
            this.displayResult(code);
            this.highlightQRCode(code);
        } else {
            this.showError('未识别到二维码，请尝试其他图片或调整图片角度');
        }
    }
    
    // 尝试解码二维码
    tryDecode(canvas) {
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        
        try {
            return jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'attemptBoth'
            });
        } catch (error) {
            console.error('二维码识别失败:', error);
            return null;
        }
    }
    
    // 使用几何校正尝试识别
    tryWithGeometricCorrection(canvas) {
        console.log('尝试几何校正...');
        
        // 方法1: 图像增强 - 提高对比度
        const enhancedCanvas = this.enhanceImage(canvas);
        let code = this.tryDecode(enhancedCanvas);
        if (code) return code;
        
        // 方法2: 旋转图像尝试
        const rotations = [0, 15, 30, 45, 60, 75, 90, -15, -30, -45];
        for (const angle of rotations) {
            if (angle === 0) continue; // 0度已经尝试过
            
            const rotatedCanvas = this.rotateImage(canvas, angle);
            code = this.tryDecode(rotatedCanvas);
            if (code) {
                console.log(`在旋转 ${angle} 度后识别成功`);
                return code;
            }
        }
        
        // 方法3: 调整图像大小
        const scales = [0.5, 0.75, 1.25, 1.5, 2.0];
        for (const scale of scales) {
            const scaledCanvas = this.scaleImage(canvas, scale);
            code = this.tryDecode(scaledCanvas);
            if (code) {
                console.log(`在缩放 ${scale} 倍后识别成功`);
                return code;
            }
        }
        
        // 方法4: 二值化处理
        const binaryCanvas = this.binarizeImage(canvas);
        code = this.tryDecode(binaryCanvas);
        if (code) {
            console.log('二值化处理后识别成功');
            return code;
        }
        
        // 方法5: 反色处理（针对黑底白码、逆光二维码）
        const invertedCanvas = this.invertImage(canvas);
        code = this.tryDecode(invertedCanvas);
        if (code) {
            console.log('反色处理后识别成功（黑底白码）');
            return code;
        }
        
        // 方法6: 反色 + 增强处理
        const invertedEnhanced = this.enhanceImage(invertedCanvas);
        code = this.tryDecode(invertedEnhanced);
        if (code) {
            console.log('反色增强处理后识别成功');
            return code;
        }
        
        // 方法7: 反色 + 二值化处理
        const invertedBinary = this.binarizeImage(invertedCanvas);
        code = this.tryDecode(invertedBinary);
        if (code) {
            console.log('反色二值化处理后识别成功');
            return code;
        }
        
        // 方法8: 反色 + 旋转尝试
        for (const angle of [15, 30, 45, 60, 75, 90, -15, -30, -45]) {
            const rotatedInverted = this.rotateImage(invertedCanvas, angle);
            code = this.tryDecode(rotatedInverted);
            if (code) {
                console.log(`反色+旋转 ${angle} 度后识别成功`);
                return code;
            }
        }
        
        return null;
    }
    
    // 图像增强 - 提高对比度
    enhanceImage(canvas) {
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // 对比度增强
        const contrast = 1.5;
        const intercept = 128 * (1 - contrast);
        
        for (let i = 0; i < data.length; i += 4) {
            data[i] = Math.max(0, Math.min(255, data[i] * contrast + intercept));     // R
            data[i+1] = Math.max(0, Math.min(255, data[i+1] * contrast + intercept)); // G
            data[i+2] = Math.max(0, Math.min(255, data[i+2] * contrast + intercept)); // B
        }
        
        const newCanvas = document.createElement('canvas');
        newCanvas.width = canvas.width;
        newCanvas.height = canvas.height;
        const newCtx = newCanvas.getContext('2d');
        newCtx.putImageData(imageData, 0, 0);
        
        return newCanvas;
    }
    
    // 旋转图像
    rotateImage(canvas, angle) {
        const radians = angle * Math.PI / 180;
        const cos = Math.abs(Math.cos(radians));
        const sin = Math.abs(Math.sin(radians));
        
        // 计算新的画布尺寸
        const newWidth = Math.ceil(canvas.width * cos + canvas.height * sin);
        const newHeight = Math.ceil(canvas.width * sin + canvas.height * cos);
        
        const newCanvas = document.createElement('canvas');
        newCanvas.width = newWidth;
        newCanvas.height = newHeight;
        const ctx = newCanvas.getContext('2d');
        
        // 设置白色背景
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, newWidth, newHeight);
        
        // 旋转并绘制图像
        ctx.translate(newWidth / 2, newHeight / 2);
        ctx.rotate(radians);
        ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
        
        return newCanvas;
    }
    
    // 缩放图像
    scaleImage(canvas, scale) {
        const newCanvas = document.createElement('canvas');
        newCanvas.width = Math.floor(canvas.width * scale);
        newCanvas.height = Math.floor(canvas.height * scale);
        const ctx = newCanvas.getContext('2d');
        
        // 使用更高质量的插值
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(canvas, 0, 0, newCanvas.width, newCanvas.height);
        
        return newCanvas;
    }
    
    // 二值化处理
    binarizeImage(canvas) {
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        // 计算灰度平均值作为阈值
        let total = 0;
        for (let i = 0; i < data.length; i += 4) {
            const gray = 0.299 * data[i] + 0.587 * data[i+1] + 0.114 * data[i+2];
            total += gray;
        }
        const threshold = total / (data.length / 4);
        
        // 二值化
        for (let i = 0; i < data.length; i += 4) {
            const gray = 0.299 * data[i] + 0.587 * data[i+1] + 0.114 * data[i+2];
            const value = gray > threshold ? 255 : 0;
            data[i] = value;
            data[i+1] = value;
            data[i+2] = value;
        }
        
        const newCanvas = document.createElement('canvas');
        newCanvas.width = canvas.width;
        newCanvas.height = canvas.height;
        const newCtx = newCanvas.getContext('2d');
        newCtx.putImageData(imageData, 0, 0);
        
        return newCanvas;
    }
    
    // 图像反色处理（用于黑底白码识别）
    invertImage(canvas) {
        const ctx = canvas.getContext('2d');
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        
        for (let i = 0; i < data.length; i += 4) {
            data[i] = 255 - data[i];     // R
            data[i+1] = 255 - data[i+1]; // G
            data[i+2] = 255 - data[i+2]; // B
        }
        
        const newCanvas = document.createElement('canvas');
        newCanvas.width = canvas.width;
        newCanvas.height = canvas.height;
        const newCtx = newCanvas.getContext('2d');
        newCtx.putImageData(imageData, 0, 0);
        
        return newCanvas;
    }
    
    // 高亮显示二维码位置
    highlightQRCode(code) {
        // 绘制边框
        this.ctx.strokeStyle = '#4a6cf7';
        this.ctx.lineWidth = 4;
        
        const points = code.location;
        this.ctx.beginPath();
        this.ctx.moveTo(points.topLeftCorner.x, points.topLeftCorner.y);
        this.ctx.lineTo(points.topRightCorner.x, points.topRightCorner.y);
        this.ctx.lineTo(points.bottomRightCorner.x, points.bottomRightCorner.y);
        this.ctx.lineTo(points.bottomLeftCorner.x, points.bottomLeftCorner.y);
        this.ctx.closePath();
        this.ctx.stroke();
        
        // 绘制四个角的标记点
        const corners = [
            points.topLeftCorner,
            points.topRightCorner,
            points.bottomRightCorner,
            points.bottomLeftCorner
        ];
        
        this.ctx.fillStyle = '#ff4444';
        corners.forEach(corner => {
            this.ctx.beginPath();
            this.ctx.arc(corner.x, corner.y, 8, 0, 2 * Math.PI);
            this.ctx.fill();
        });
    }
    
    // 显示识别结果
    displayResult(code) {
        // 清除之前的结果
        this.clearResult();
        
        // 创建结果内容
        const resultContent = document.createElement('div');
        resultContent.className = 'result-content';
        
        // 结果类型标题
        const typeHeader = document.createElement('h3');
        typeHeader.textContent = '识别结果：';
        resultContent.appendChild(typeHeader);
        
        // 结果内容
        const resultText = document.createElement('p');
        resultText.textContent = code.data;
        resultContent.appendChild(resultText);
        
        // 检查是否为链接
        if (this.isValidURL(code.data)) {
            const linkBtn = document.createElement('button');
            linkBtn.className = 'btn btn-link';
            linkBtn.textContent = '打开链接';
            linkBtn.onclick = () => {
                window.open(code.data, '_blank');
            };
            resultContent.appendChild(linkBtn);
            
            // 复制链接按钮
            const copyBtn = document.createElement('button');
            copyBtn.className = 'btn btn-link';
            copyBtn.style.marginLeft = '10px';
            copyBtn.style.background = '#6c757d';
            copyBtn.textContent = '复制链接';
            copyBtn.onclick = () => {
                this.copyToClipboard(code.data);
            };
            resultContent.appendChild(copyBtn);
        } else {
            // 复制文本按钮
            const copyBtn = document.createElement('button');
            copyBtn.className = 'btn btn-link';
            copyBtn.style.background = '#6c757d';
            copyBtn.textContent = '复制文本';
            copyBtn.onclick = () => {
                this.copyToClipboard(code.data);
            };
            resultContent.appendChild(copyBtn);
        }
        
        // 隐藏无结果提示，显示结果
        this.noResult.style.display = 'none';
        this.resultContainer.appendChild(resultContent);
    }
    
    // 验证是否为有效URL
    isValidURL(string) {
        try {
            const url = new URL(string);
            return url.protocol === 'http:' || url.protocol === 'https:';
        } catch (_) {
            return false;
        }
    }
    
    // 复制到剪贴板
    async copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            this.showToast('已复制到剪贴板');
        } catch (error) {
            console.error('复制失败:', error);
            this.showError('复制失败，请手动复制');
        }
    }
    
    // 显示提示消息
    showToast(message) {
        // 创建临时提示元素
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #28a745;
            color: white;
            padding: 12px 24px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 1000;
            animation: fadeInOut 3s ease-in-out;
        `;
        toast.textContent = message;
        
        // 添加动画样式
        const style = document.createElement('style');
        style.textContent = `
            @keyframes fadeInOut {
                0% { opacity: 0; transform: translateY(-20px); }
                10% { opacity: 1; transform: translateY(0); }
                90% { opacity: 1; transform: translateY(0); }
                100% { opacity: 0; transform: translateY(-20px); }
            }
        `;
        document.head.appendChild(style);
        
        document.body.appendChild(toast);
        
        // 3秒后移除
        setTimeout(() => {
            toast.remove();
            style.remove();
        }, 3000);
    }
    
    // 显示错误消息
    showError(message) {
        // 清除之前的结果
        this.clearResult();
        
        // 显示错误
        this.noResult.textContent = message;
        this.noResult.style.color = '#dc3545';
        this.noResult.style.display = 'block';
    }
    
    // 清除结果
    clearResult() {
        const resultContents = this.resultContainer.querySelectorAll('.result-content');
        resultContents.forEach(content => content.remove());
        
        // 重置无结果提示
        this.noResult.textContent = '暂无识别结果';
        this.noResult.style.color = '#6c757d';
        this.noResult.style.display = 'block';
    }
}

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
    new QRCodeScanner();
    
    // 添加入场动画
    const container = document.querySelector('.container');
    container.style.opacity = '0';
    container.style.transform = 'translateY(20px)';
    container.style.transition = 'all 0.5s ease';
    
    setTimeout(() => {
        container.style.opacity = '1';
        container.style.transform = 'translateY(0)';
    }, 100);
});
