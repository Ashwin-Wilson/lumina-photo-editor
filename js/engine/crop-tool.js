/**
 * Lumina Photo Editor - Crop & Geometry Transform Engine
 * Aspect ratios, rule of thirds, rotation, straighten, and flip tools.
 */

export class CropTool {
  constructor() {
    this.aspectRatio = 'free'; // 'free', 'original', '1:1', '4:3', '3:2', '16:9', '9:16', '5:4', '2:1'
    this.rotationAngle = 0;   // -45 to +45 deg (straighten)
    this.rotateSteps = 0;     // 0, 90, 180, 270 deg
    this.flipH = false;
    this.flipV = false;

    // Normalized crop box: x, y, width, height (0.0 to 1.0 relative to uncropped image)
    this.cropRect = { x: 0, y: 0, width: 1, height: 1 };
    this.isCropping = false;
    this.activeHandle = null;
    this.dragStart = null;
  }

  reset() {
    this.aspectRatio = 'free';
    this.rotationAngle = 0;
    this.rotateSteps = 0;
    this.flipH = false;
    this.flipV = false;
    this.cropRect = { x: 0, y: 0, width: 1, height: 1 };
  }

  setAspectRatio(ratioStr, imgWidth, imgHeight) {
    this.aspectRatio = ratioStr;
    this.adjustCropToAspect(imgWidth, imgHeight);
  }

  adjustCropToAspect(imgWidth, imgHeight) {
    if (this.aspectRatio === 'free') return;

    let targetRatio = 1;
    if (this.aspectRatio === 'original') {
      targetRatio = imgWidth / imgHeight;
    } else {
      const parts = this.aspectRatio.split(':').map(Number);
      if (parts.length === 2 && parts[1] > 0) {
        targetRatio = parts[0] / parts[1];
      }
    }

    const currentImgRatio = imgWidth / imgHeight;
    let newW = 1.0;
    let newH = 1.0;

    if (targetRatio > currentImgRatio) {
      newW = 1.0;
      newH = (imgWidth / targetRatio) / imgHeight;
    } else {
      newH = 1.0;
      newW = (imgHeight * targetRatio) / imgWidth;
    }

    newW = Math.min(1.0, Math.max(0.1, newW));
    newH = Math.min(1.0, Math.max(0.1, newH));

    this.cropRect.width = newW;
    this.cropRect.height = newH;
    this.cropRect.x = (1.0 - newW) * 0.5;
    this.cropRect.y = (1.0 - newH) * 0.5;
  }

  rotate90(clockwise = true) {
    this.rotateSteps = (this.rotateSteps + (clockwise ? 90 : -90) + 360) % 360;
    // Reset crop rect when rotating 90
    this.cropRect = { x: 0, y: 0, width: 1, height: 1 };
  }

  toggleFlipH() {
    this.flipH = !this.flipH;
  }

  toggleFlipV() {
    this.flipV = !this.flipV;
  }

  /**
   * Applies the geometric transforms (rotation, flip, crop) to source image
   * and renders the resulting cropped canvas.
   */
  applyTransform(sourceImage, targetCanvas) {
    const rawW = sourceImage.naturalWidth || sourceImage.width;
    const rawH = sourceImage.naturalHeight || sourceImage.height;

    // Step 1: Base Canvas for Rotation & Flip
    const baseCanvas = document.createElement('canvas');
    const isQuarterTurn = this.rotateSteps === 90 || this.rotateSteps === 270;
    baseCanvas.width = isQuarterTurn ? rawH : rawW;
    baseCanvas.height = isQuarterTurn ? rawW : rawH;

    const bCtx = baseCanvas.getContext('2d');
    bCtx.save();
    bCtx.translate(baseCanvas.width * 0.5, baseCanvas.height * 0.5);

    // Apply 90-degree step rotations + continuous straighten angle
    const totalRad = ((this.rotateSteps + this.rotationAngle) * Math.PI) / 180.0;
    bCtx.rotate(totalRad);

    // Apply Flip
    bCtx.scale(this.flipH ? -1 : 1, this.flipV ? -1 : 1);

    bCtx.drawImage(sourceImage, -rawW * 0.5, -rawH * 0.5);
    bCtx.restore();

    // Step 2: Apply Crop Bounds
    const cropX = Math.round(this.cropRect.x * baseCanvas.width);
    const cropY = Math.round(this.cropRect.y * baseCanvas.height);
    const cropW = Math.max(1, Math.round(this.cropRect.width * baseCanvas.width));
    const cropH = Math.max(1, Math.round(this.cropRect.height * baseCanvas.height));

    targetCanvas.width = cropW;
    targetCanvas.height = cropH;

    const tCtx = targetCanvas.getContext('2d');
    tCtx.drawImage(baseCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    return { baseCanvas, cropW, cropH };
  }
}
