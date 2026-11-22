/**
 * Lumina Photo Editor - Advanced Background Blur / Lens Blur Engine
 * Features AI subject segmentation, radial portrait bokeh, linear tilt-shift,
 * edge feathering, bokeh specular highlight boost, and mask preview overlay.
 */

export class BlurEngine {
  constructor() {
    this.enabled = false;
    this.mode = 'ai'; // 'ai' | 'radial' | 'linear' | 'brush'
    this.blurRadius = 25; // 0 to 80 px
    this.feather = 20;    // 0 to 60 px
    this.bokehBoost = 35; // 0 to 100 %
    this.invertMask = false;
    this.showMaskOverlay = false;

    // Radial Bokeh settings (normalized 0 to 1)
    this.radialFocus = {
      x: 0.5,
      y: 0.45,
      radiusX: 0.28,
      radiusY: 0.38
    };

    // Linear Bokeh settings (normalized 0 to 1)
    this.linearFocus = {
      centerY: 0.5,
      bandHeight: 0.25
    };

    // Cached mask buffer
    this.maskCanvas = document.createElement('canvas');
    this.featheredMaskCanvas = document.createElement('canvas');
    this.blurredCanvas = document.createElement('canvas');

    // AI model state
    this.aiSegmentation = null;
    this.aiMaskData = null;
    this.isAiLoading = false;
    this.aiReady = false;

    // Brush mask state
    this.brushCanvas = document.createElement('canvas');
    this.brushMode = 'paint'; // 'paint' | 'erase'
    this.brushSize = 40;
  }

  reset() {
    this.enabled = false;
    this.mode = 'ai';
    this.blurRadius = 25;
    this.feather = 20;
    this.bokehBoost = 35;
    this.invertMask = false;
    this.showMaskOverlay = false;
    this.aiMaskData = null;
    this.clearBrush();
  }

  clearBrush() {
    const ctx = this.brushCanvas.getContext('2d');
    ctx.clearRect(0, 0, this.brushCanvas.width, this.brushCanvas.height);
  }

  /**
   * Initializes MediaPipe Selfie Segmentation via CDN if available
   */
  async initAiModel() {
    if (this.aiReady || this.isAiLoading) return;
    this.isAiLoading = true;

    try {
      if (typeof window.SelfieSegmentation === 'undefined') {
        await this.loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/selfie_segmentation.js');
      }

      if (typeof window.SelfieSegmentation !== 'undefined') {
        this.aiSegmentation = new window.SelfieSegmentation({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
        });

        this.aiSegmentation.setOptions({
          modelSelection: 1 // 1 = landscape/accurate model, 0 = general
        });

        this.aiSegmentation.onResults((results) => {
          if (results.segmentationMask) {
            this.aiMaskData = results.segmentationMask;
            this.aiReady = true;
          }
        });
      }
    } catch (err) {
      console.warn('MediaPipe CDN unavailable, falling back to smart saliency subject detection:', err);
      this.aiReady = false;
    } finally {
      this.isAiLoading = false;
    }
  }

  loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.crossOrigin = 'anonymous';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(script);
    });
  }

  /**
   * Trigger AI segmentation run on a given image/canvas
   */
  async runAiSegmentation(sourceCanvas) {
    if (!this.aiSegmentation) {
      await this.initAiModel();
    }

    if (this.aiSegmentation) {
      try {
        await this.aiSegmentation.send({ image: sourceCanvas });
        return true;
      } catch (err) {
        console.warn('AI segmentation inference failed, using fallback:', err);
      }
    }

    // Fallback: Smart Saliency Foreground Mask
    this.generateSaliencyMask(sourceCanvas);
    return true;
  }

  /**
   * Smart Saliency Foreground Detector (Fallback when offline or non-human subject):
   * Combines center prior, color distance from background borders, and edge gradients.
   */
  generateSaliencyMask(sourceCanvas) {
    const width = sourceCanvas.width;
    const height = sourceCanvas.height;
    const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    const maskCtx = this.maskCanvas.getContext('2d');
    this.maskCanvas.width = width;
    this.maskCanvas.height = height;
    const maskImgData = maskCtx.createImageData(width, height);
    const maskData = maskImgData.data;

    // Sample average background color from border margins
    let borderR = 0, borderG = 0, borderB = 0, borderCount = 0;
    const step = Math.max(1, Math.floor(width / 50));
    for (let x = 0; x < width; x += step) {
      const topIdx = x * 4;
      const botIdx = ((height - 1) * width + x) * 4;
      borderR += data[topIdx] + data[botIdx];
      borderG += data[topIdx + 1] + data[botIdx + 1];
      borderB += data[topIdx + 2] + data[botIdx + 2];
      borderCount += 2;
    }
    for (let y = 0; y < height; y += step) {
      const leftIdx = (y * width) * 4;
      const rightIdx = (y * width + (width - 1)) * 4;
      borderR += data[leftIdx] + data[rightIdx];
      borderG += data[leftIdx + 1] + data[rightIdx + 1];
      borderB += data[leftIdx + 2] + data[rightIdx + 2];
      borderCount += 2;
    }

    const bgR = borderR / borderCount;
    const bgG = borderG / borderCount;
    const bgB = borderB / borderCount;

    const centerX = width * 0.5;
    const centerY = height * 0.45;
    const maxRadius = Math.sqrt(centerX * centerX + centerY * centerY);

    for (let y = 0; y < height; y++) {
      const row = y * width;
      const dy = (y - centerY) * 1.2; // Slightly oval for portrait
      for (let x = 0; x < width; x++) {
        const idx = (row + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        // Color distance from border background
        const colorDiff = Math.sqrt(
          (r - bgR) * (r - bgR) +
          (g - bgG) * (g - bgG) +
          (b - bgB) * (b - bgB)
        ) / 255.0;

        // Center spatial prior
        const dx = x - centerX;
        const dist = Math.sqrt(dx * dx + dy * dy) / maxRadius;
        const centerPrior = Math.max(0, 1.0 - Math.pow(dist, 1.8));

        // Combined subject probability
        const subjectProb = Math.min(1.0, (colorDiff * 0.5 + centerPrior * 0.5) * 1.5);
        const maskVal = Math.round(subjectProb * 255);

        maskData[idx] = maskVal;
        maskData[idx + 1] = maskVal;
        maskData[idx + 2] = maskVal;
        maskData[idx + 3] = 255;
      }
    }

    maskCtx.putImageData(maskImgData, 0, 0);
  }

  /**
   * Generates base grayscale mask depending on active mode (0 = blur background, 255 = sharp subject)
   */
  generateBaseMask(sourceCanvas) {
    const width = sourceCanvas.width;
    const height = sourceCanvas.height;

    this.maskCanvas.width = width;
    this.maskCanvas.height = height;
    const ctx = this.maskCanvas.getContext('2d');

    if (this.mode === 'ai') {
      if (this.aiMaskData) {
        // Draw MediaPipe neural mask
        ctx.drawImage(this.aiMaskData, 0, 0, width, height);
      } else {
        this.generateSaliencyMask(sourceCanvas);
      }
    } else if (this.mode === 'radial') {
      // Radial / Portrait Bokeh (Smooth elliptical gradient)
      const cx = this.radialFocus.x * width;
      const cy = this.radialFocus.y * height;
      const rx = this.radialFocus.radiusX * width;
      const ry = this.radialFocus.radiusY * height;

      const imgData = ctx.createImageData(width, height);
      const data = imgData.data;

      for (let y = 0; y < height; y++) {
        const dy = (y - cy) / (ry || 1);
        const row = y * width;
        for (let x = 0; x < width; x++) {
          const dx = (x - cx) / (rx || 1);
          const dist = Math.sqrt(dx * dx + dy * dy);

          // 1 inside ellipse, smooth transition 0 outside
          let val = 0;
          if (dist < 0.65) {
            val = 255;
          } else if (dist < 1.0) {
            const t = (1.0 - dist) / 0.35;
            val = Math.round(t * t * (3 - 2 * t) * 255);
          } else {
            val = 0;
          }

          const idx = (row + x) * 4;
          data[idx] = val;
          data[idx + 1] = val;
          data[idx + 2] = val;
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } else if (this.mode === 'linear') {
      // Linear / Tilt-Shift
      const cy = this.linearFocus.centerY * height;
      const halfBand = (this.linearFocus.bandHeight * height) * 0.5;

      const imgData = ctx.createImageData(width, height);
      const data = imgData.data;

      for (let y = 0; y < height; y++) {
        const distY = Math.abs(y - cy);
        let val = 0;
        if (distY < halfBand * 0.6) {
          val = 255;
        } else if (distY < halfBand) {
          const t = (halfBand - distY) / (halfBand * 0.4);
          val = Math.round(t * 255);
        } else {
          val = 0;
        }

        const row = y * width;
        for (let x = 0; x < width; x++) {
          const idx = (row + x) * 4;
          data[idx] = val;
          data[idx + 1] = val;
          data[idx + 2] = val;
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } else if (this.mode === 'brush') {
      // Brush mask
      if (this.brushCanvas.width !== width || this.brushCanvas.height !== height) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);
      } else {
        ctx.drawImage(this.brushCanvas, 0, 0);
      }
    }
  }

  /**
   * Applies edge feathering to the mask buffer.
   * Feathering performs an edge-softening blur on the mask so subject cutout transitions smoothly.
   */
  applyMaskFeathering(width, height) {
    this.featheredMaskCanvas.width = width;
    this.featheredMaskCanvas.height = height;
    const fCtx = this.featheredMaskCanvas.getContext('2d');

    // Draw base mask
    fCtx.drawImage(this.maskCanvas, 0, 0);

    const featherPx = Math.max(1, Math.round(this.feather));
    if (featherPx > 2) {
      // Fast box/stack blur on mask canvas
      this.fastBlurCanvas(this.featheredMaskCanvas, featherPx);
    }
  }

  /**
   * High performance client-side Fast Box/Stack Blur
   */
  fastBlurCanvas(canvas, radius) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const width = canvas.width;
    const height = canvas.height;
    if (radius <= 0) return;

    // Multi-pass box blur approximates Gaussian blur (3 passes = standard Gaussian)
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;

    // 2-pass horizontal & vertical for smooth feathering
    this.boxBlurPass(data, width, height, radius);
    this.boxBlurPass(data, width, height, Math.max(1, Math.round(radius * 0.7)));

    ctx.putImageData(imgData, 0, 0);
  }

  boxBlurPass(data, width, height, radius) {
    const r = Math.min(Math.floor(radius), 40);
    const len = width * height;
    const temp = new Uint8ClampedArray(data);

    // Horizontal pass
    for (let y = 0; y < height; y++) {
      const rowOffset = y * width;
      let sumR = 0, sumG = 0, sumB = 0, sumA = 0;
      let count = 0;

      // Init window
      for (let x = -r; x <= r; x++) {
        const px = Math.min(width - 1, Math.max(0, x));
        const idx = (rowOffset + px) * 4;
        sumR += temp[idx];
        sumG += temp[idx + 1];
        sumB += temp[idx + 2];
        sumA += temp[idx + 3];
        count++;
      }

      for (let x = 0; x < width; x++) {
        const currentIdx = (rowOffset + x) * 4;
        data[currentIdx] = sumR / count;
        data[currentIdx + 1] = sumG / count;
        data[currentIdx + 2] = sumB / count;
        data[currentIdx + 3] = sumA / count;

        const leftPx = Math.max(0, x - r);
        const rightPx = Math.min(width - 1, x + r + 1);
        const leftIdx = (rowOffset + leftPx) * 4;
        const rightIdx = (rowOffset + rightPx) * 4;

        sumR += temp[rightIdx] - temp[leftIdx];
        sumG += temp[rightIdx + 1] - temp[leftIdx + 1];
        sumB += temp[rightIdx + 2] - temp[leftIdx + 2];
        sumA += temp[rightIdx + 3] - temp[leftIdx + 3];
      }
    }

    // Copy for vertical pass
    temp.set(data);

    // Vertical pass
    for (let x = 0; x < width; x++) {
      let sumR = 0, sumG = 0, sumB = 0, sumA = 0;
      let count = 0;

      for (let y = -r; y <= r; y++) {
        const py = Math.min(height - 1, Math.max(0, y));
        const idx = (py * width + x) * 4;
        sumR += temp[idx];
        sumG += temp[idx + 1];
        sumB += temp[idx + 2];
        sumA += temp[idx + 3];
        count++;
      }

      for (let y = 0; y < height; y++) {
        const currentIdx = (y * width + x) * 4;
        data[currentIdx] = sumR / count;
        data[currentIdx + 1] = sumG / count;
        data[currentIdx + 2] = sumB / count;
        data[currentIdx + 3] = sumA / count;

        const topPy = Math.max(0, y - r);
        const botPy = Math.min(height - 1, y + r + 1);
        const topIdx = (topPy * width + x) * 4;
        const botIdx = (botPy * width + x) * 4;

        sumR += temp[botIdx] - temp[topIdx];
        sumG += temp[botIdx + 1] - temp[topIdx + 1];
        sumB += temp[botIdx + 2] - temp[topIdx + 2];
        sumA += temp[botIdx + 3] - temp[topIdx + 3];
      }
    }
  }

  /**
   * Generates blurred background buffer with bokeh highlight enhancement
   */
  generateBlurredBackground(sourceCanvas) {
    const width = sourceCanvas.width;
    const height = sourceCanvas.height;

    this.blurredCanvas.width = width;
    this.blurredCanvas.height = height;
    const bCtx = this.blurredCanvas.getContext('2d', { willReadFrequently: true });

    // Copy source
    bCtx.drawImage(sourceCanvas, 0, 0);

    // Bokeh Highlight Boost: boost specular out-of-focus highlights
    if (this.bokehBoost > 0) {
      const imgData = bCtx.getImageData(0, 0, width, height);
      const data = imgData.data;
      const boostFactor = (this.bokehBoost / 100.0) * 1.5;
      const threshold = 170;

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (luma > threshold) {
          const excess = (luma - threshold) / (255 - threshold);
          const multiplier = 1.0 + excess * boostFactor;
          data[i] = Math.min(255, r * multiplier);
          data[i + 1] = Math.min(255, g * multiplier);
          data[i + 2] = Math.min(255, b * multiplier);
        }
      }
      bCtx.putImageData(imgData, 0, 0);
    }

    // Apply optical blur
    this.fastBlurCanvas(this.blurredCanvas, this.blurRadius);
  }

  /**
   * Composites the sharp foreground and blurred background using the feathered mask buffer
   */
  apply(sourceCanvas, targetCanvas) {
    if (!this.enabled || this.blurRadius <= 0) {
      const tgtCtx = targetCanvas.getContext('2d');
      tgtCtx.drawImage(sourceCanvas, 0, 0);
      return;
    }

    const width = sourceCanvas.width;
    const height = sourceCanvas.height;

    // 1. Generate base mask
    this.generateBaseMask(sourceCanvas);

    // 2. Feather the mask edges
    this.applyMaskFeathering(width, height);

    // 3. Generate blurred background
    this.generateBlurredBackground(sourceCanvas);

    // 4. Composite pixels
    const sharpCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    const blurCtx = this.blurredCanvas.getContext('2d', { willReadFrequently: true });
    const maskCtx = this.featheredMaskCanvas.getContext('2d', { willReadFrequently: true });
    const outCtx = targetCanvas.getContext('2d', { willReadFrequently: true });

    const sharpData = sharpCtx.getImageData(0, 0, width, height).data;
    const blurData = blurCtx.getImageData(0, 0, width, height).data;
    const maskData = maskCtx.getImageData(0, 0, width, height).data;

    const outImgData = outCtx.createImageData(width, height);
    const outData = outImgData.data;

    const invert = this.invertMask;
    const showMask = this.showMaskOverlay;

    for (let i = 0; i < sharpData.length; i += 4) {
      let maskVal = maskData[i] / 255.0; // 1 = sharp subject, 0 = blur background
      if (invert) maskVal = 1.0 - maskVal;

      const rSharp = sharpData[i];
      const gSharp = sharpData[i + 1];
      const bSharp = sharpData[i + 2];

      const rBlur = blurData[i];
      const gBlur = blurData[i + 1];
      const bBlur = blurData[i + 2];

      // Alpha blend
      let r = rSharp * maskVal + rBlur * (1.0 - maskVal);
      let g = gSharp * maskVal + gBlur * (1.0 - maskVal);
      let b = bSharp * maskVal + bBlur * (1.0 - maskVal);

      // Ruby Red Mask Overlay for visual inspection (Lightroom style 'O' key)
      if (showMask) {
        const bgWeight = (1.0 - maskVal) * 0.45;
        r = r * (1 - bgWeight) + 240 * bgWeight;
        g = g * (1 - bgWeight) + 30 * bgWeight;
        b = b * (1 - bgWeight) + 60 * bgWeight;
      }

      outData[i] = r;
      outData[i + 1] = g;
      outData[i + 2] = b;
      outData[i + 3] = 255;
    }

    outCtx.putImageData(outImgData, 0, 0);
  }
}
