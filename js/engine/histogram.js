/**
 * Lumina Photo Editor - Real-Time RGB & Luminance Histogram
 * Renders smooth curves with clipping indicators matching Adobe Lightroom.
 */

export class Histogram {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.showClipping = false;
    this.hasShadowClip = false;
    this.hasHighlightClip = false;
  }

  update(sourceCanvas) {
    if (!sourceCanvas || sourceCanvas.width === 0 || sourceCanvas.height === 0) return;

    const width = this.canvas.width;
    const height = this.canvas.height;
    const ctx = this.ctx;

    // Downsample source image for instant 60fps histogram calculation
    const sampleW = Math.min(sourceCanvas.width, 180);
    const sampleH = Math.min(sourceCanvas.height, 180);

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = sampleW;
    tempCanvas.height = sampleH;
    const tCtx = tempCanvas.getContext('2d');
    tCtx.drawImage(sourceCanvas, 0, 0, sampleW, sampleH);

    const imgData = tCtx.getImageData(0, 0, sampleW, sampleH);
    const data = imgData.data;
    const totalPixels = sampleW * sampleH;

    const rBins = new Uint32Array(256);
    const gBins = new Uint32Array(256);
    const bBins = new Uint32Array(256);
    const lumaBins = new Uint32Array(256);

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luma = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);

      rBins[r]++;
      gBins[g]++;
      bBins[b]++;
      lumaBins[luma]++;
    }

    // Check clipping
    this.hasShadowClip = (rBins[0] + gBins[0] + bBins[0]) > totalPixels * 0.02;
    this.hasHighlightClip = (rBins[255] + gBins[255] + bBins[255]) > totalPixels * 0.02;

    // Find max bin value for normalization (ignore extreme ends 0 & 255 for curve scaling)
    let maxBin = 1;
    for (let i = 2; i < 254; i++) {
      if (rBins[i] > maxBin) maxBin = rBins[i];
      if (gBins[i] > maxBin) maxBin = gBins[i];
      if (bBins[i] > maxBin) maxBin = bBins[i];
      if (lumaBins[i] > maxBin) maxBin = lumaBins[i];
    }

    // Clear background
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#0a0a0e';
    ctx.fillRect(0, 0, width, height);

    // Draw subtle grid lines (quarter tones)
    ctx.strokeStyle = '#1d1f28';
    ctx.lineWidth = 1;
    for (let q = 1; q < 4; q++) {
      const x = Math.round((width * q) / 4);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Helper to draw a curve
    const drawChannelCurve = (bins, strokeColor, fillColor) => {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);

      for (let i = 0; i < 256; i++) {
        const x = (i / 255) * width;
        const normalized = Math.min(1.0, bins[i] / maxBin);
        const y = height - normalized * (height - 6);
        ctx.lineTo(x, y);
      }

      ctx.lineTo(width, height);
      ctx.closePath();

      if (fillColor) {
        ctx.fillStyle = fillColor;
        ctx.fill();
      }

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    };

    // Draw curves with additive look
    ctx.globalCompositeOperation = 'screen';
    drawChannelCurve(rBins, 'rgba(239, 68, 68, 0.8)', 'rgba(239, 68, 68, 0.15)');
    drawChannelCurve(gBins, 'rgba(34, 197, 94, 0.8)', 'rgba(34, 197, 94, 0.15)');
    drawChannelCurve(bBins, 'rgba(59, 130, 246, 0.8)', 'rgba(59, 130, 246, 0.15)');
    ctx.globalCompositeOperation = 'source-over';

    // Draw master luminance overlay
    drawChannelCurve(lumaBins, 'rgba(255, 255, 255, 0.75)', null);

    return {
      hasShadowClip: this.hasShadowClip,
      hasHighlightClip: this.hasHighlightClip
    };
  }
}
