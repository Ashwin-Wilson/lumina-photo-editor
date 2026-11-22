/**
 * Lumina Photo Editor - High Performance Client-Side Image Processor
 * Real-time tone curves, color balance, vibrance, auto-enhancement, and effects.
 */

export class ImageProcessor {
  constructor() {
    this.defaultSettings = {
      // Light
      exposure: 0,     // -100 to +100
      brightness: 0,   // -100 to +100
      contrast: 0,     // -100 to +100
      highlights: 0,   // -100 to +100
      shadows: 0,      // -100 to +100
      whites: 0,       // -100 to +100
      blacks: 0,       // -100 to +100

      // Color
      temp: 0,         // -100 (Cool/Blue) to +100 (Warm/Yellow)
      tint: 0,         // -100 (Green) to +100 (Magenta)
      vibrance: 0,     // -100 to +100 (Skin-tone friendly)
      saturation: 0,   // -100 to +100

      // Split Toning / Color Grading
      shadowsHue: 210, // 0 to 360
      shadowsSat: 0,   // 0 to 100
      highlightsHue: 40,// 0 to 360
      highlightsSat: 0,// 0 to 100
      splitBalance: 0, // -100 to +100

      // Effects & Details
      clarity: 0,      // 0 to 100
      dehaze: 0,       // 0 to 100
      vignette: 0,     // -100 (dark) to +100 (white)
      sharpen: 0,      // 0 to 100
      grain: 0,        // 0 to 100

      // Auto Enhancement
      autoEnhance: 0   // 0 to 100
    };

    this.settings = { ...this.defaultSettings };
    this.computedEnhance = null;
  }

  reset() {
    this.settings = { ...this.defaultSettings };
    this.computedEnhance = null;
  }

  resetSection(section) {
    if (section === 'light') {
      ['exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks'].forEach(k => {
        this.settings[k] = this.defaultSettings[k];
      });
    } else if (section === 'color') {
      ['temp', 'tint', 'vibrance', 'saturation'].forEach(k => {
        this.settings[k] = this.defaultSettings[k];
      });
    } else if (section === 'grading') {
      ['shadowsSat', 'highlightsSat', 'splitBalance'].forEach(k => {
        this.settings[k] = this.defaultSettings[k];
      });
    } else if (section === 'effects') {
      ['clarity', 'dehaze', 'vignette', 'sharpen', 'grain'].forEach(k => {
        this.settings[k] = this.defaultSettings[k];
      });
    }
  }

  /**
   * Analyze input canvas to compute auto-enhancement parameters:
   * Dynamic range stretching, exposure compensation, highlight/shadow recovery, and warmth
   */
  analyzeAutoEnhance(sourceCanvas) {
    const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    const { width, height } = sourceCanvas;
    // Downscale for instant histogram analysis
    const sampleW = Math.min(width, 240);
    const sampleH = Math.min(height, 240);
    const offCanvas = document.createElement('canvas');
    offCanvas.width = sampleW;
    offCanvas.height = sampleH;
    const offCtx = offCanvas.getContext('2d');
    offCtx.drawImage(sourceCanvas, 0, 0, sampleW, sampleH);

    const imgData = offCtx.getImageData(0, 0, sampleW, sampleH);
    const data = imgData.data;
    const totalPixels = sampleW * sampleH;

    const hist = new Uint32Array(256);
    let sumLuma = 0;
    let sumR = 0, sumG = 0, sumB = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const luma = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      hist[luma]++;
      sumLuma += luma;
      sumR += r;
      sumG += g;
      sumB += b;
    }

    const avgLuma = sumLuma / totalPixels;
    const avgR = sumR / totalPixels;
    const avgG = sumG / totalPixels;
    const avgB = sumB / totalPixels;

    // Find 1st and 99th percentiles for dynamic range
    let count = 0;
    let p1 = 0, p99 = 255;
    for (let i = 0; i < 256; i++) {
      count += hist[i];
      if (p1 === 0 && count >= totalPixels * 0.015) p1 = i;
      if (count >= totalPixels * 0.985) { p99 = i; break; }
    }

    // Exposure offset based on target middle gray (~128)
    let autoExposure = 0;
    if (avgLuma < 100) {
      autoExposure = Math.min(45, Math.round((115 - avgLuma) * 0.5));
    } else if (avgLuma > 165) {
      autoExposure = Math.max(-35, Math.round((140 - avgLuma) * 0.4));
    }

    // Contrast adjustment
    const dynamicRange = p99 - p1;
    let autoContrast = 0;
    if (dynamicRange < 180) {
      autoContrast = Math.min(35, Math.round((180 - dynamicRange) * 0.35));
    }

    // Shadow & Highlight balance
    let autoShadows = 0;
    let autoHighlights = 0;
    if (p1 < 15 && avgLuma < 120) {
      autoShadows = 28; // Lift crushed shadows
    }
    if (p99 > 240) {
      autoHighlights = -22; // Recover bright highlights
    }

    // White Balance auto-correction
    const avgMax = Math.max(avgR, avgG, avgB);
    const autoTemp = Math.round(((avgR - avgB) / (avgMax || 1)) * -25);
    const autoTint = Math.round(((avgG - (avgR + avgB) * 0.5) / (avgMax || 1)) * -20);

    this.computedEnhance = {
      exposure: autoExposure,
      contrast: Math.max(12, autoContrast),
      highlights: autoHighlights,
      shadows: autoShadows,
      whites: 12,
      blacks: -8,
      vibrance: 22,
      saturation: 6,
      clarity: 15,
      temp: Math.max(-20, Math.min(20, autoTemp)),
      tint: Math.max(-15, Math.min(15, autoTint)),
      sharpen: 20
    };

    return this.computedEnhance;
  }

  /**
   * Generates a 256-element fast RGB tone mapping lookup table (LUT)
   */
  generateToneLUT() {
    const lutR = new Uint8ClampedArray(256);
    const lutG = new Uint8ClampedArray(256);
    const lutB = new Uint8ClampedArray(256);

    // Apply auto-enhance blend
    const blendEnhance = (val, enhanceVal) => {
      const intensity = (this.settings.autoEnhance || 0) / 100;
      return val + (enhanceVal || 0) * intensity;
    };

    const enh = this.computedEnhance || {};
    const exposure = blendEnhance(this.settings.exposure, enh.exposure);
    const brightness = blendEnhance(this.settings.brightness, 0);
    const contrast = blendEnhance(this.settings.contrast, enh.contrast);
    const highlights = blendEnhance(this.settings.highlights, enh.highlights);
    const shadows = blendEnhance(this.settings.shadows, enh.shadows);
    const whites = blendEnhance(this.settings.whites, enh.whites);
    const blacks = blendEnhance(this.settings.blacks, enh.blacks);
    const dehaze = blendEnhance(this.settings.dehaze, 0);

    // Exposure multiplier: 2^(exp/50)
    const expFactor = Math.pow(2, exposure / 45);

    // Contrast factor
    const cFactor = Math.tan(((contrast + 100) / 400) * Math.PI);

    // Temp & Tint shifts
    const temp = blendEnhance(this.settings.temp, enh.temp);
    const tint = blendEnhance(this.settings.tint, enh.tint);

    const rShift = (temp * 0.8) + (tint * 0.5);
    const gShift = -(tint * 0.8);
    const bShift = -(temp * 0.8) + (tint * 0.2);

    for (let i = 0; i < 256; i++) {
      let norm = i / 255.0;

      // 1. Exposure & Brightness
      norm = norm * expFactor + (brightness / 255.0);

      // 2. Highlights & Shadows
      if (shadows !== 0 && norm < 0.6) {
        const shadowWeight = Math.pow(1.0 - (norm / 0.6), 1.5);
        norm += (shadows / 100.0) * 0.35 * shadowWeight;
      }
      if (highlights !== 0 && norm > 0.4) {
        const highWeight = Math.pow((norm - 0.4) / 0.6, 1.5);
        norm += (highlights / 100.0) * 0.35 * highWeight;
      }

      // 3. Whites & Blacks
      if (whites !== 0 && norm > 0.7) {
        const whiteWeight = (norm - 0.7) / 0.3;
        norm += (whites / 100.0) * 0.25 * whiteWeight;
      }
      if (blacks !== 0 && norm < 0.3) {
        const blackWeight = (0.3 - norm) / 0.3;
        norm += (blacks / 100.0) * 0.25 * blackWeight;
      }

      // 4. Dehaze
      if (dehaze > 0) {
        norm = norm * (1 + dehaze * 0.003) - (dehaze * 0.0015);
      }

      // 5. Contrast (S-Curve about midtone 0.5)
      norm = (norm - 0.5) * cFactor + 0.5;

      const baseVal = norm * 255.0;

      lutR[i] = Math.round(baseVal + rShift);
      lutG[i] = Math.round(baseVal + gShift);
      lutB[i] = Math.round(baseVal + bShift);
    }

    return { lutR, lutG, lutB };
  }

  /**
   * Helper: Convert Hue/Sat to RGB offset
   */
  hslToRgbOffset(h, s) {
    if (s <= 0) return [0, 0, 0];
    const c = (s / 100.0) * 60.0;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    let r1 = 0, g1 = 0, b1 = 0;
    if (h >= 0 && h < 60) { r1 = c; g1 = x; }
    else if (h < 120) { r1 = x; g1 = c; }
    else if (h < 180) { g1 = c; b1 = x; }
    else if (h < 240) { g1 = x; b1 = c; }
    else if (h < 300) { r1 = x; b1 = c; }
    else { r1 = c; b1 = x; }
    return [r1, g1, b1];
  }

  /**
   * Main rendering pass. Applies tone curves, vibrance, saturation,
   * split toning, clarity, vignette, sharpening, and grain.
   */
  process(sourceCanvas, targetCanvas, options = {}) {
    const width = sourceCanvas.width;
    const height = sourceCanvas.height;

    targetCanvas.width = width;
    targetCanvas.height = height;

    const srcCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
    const tgtCtx = targetCanvas.getContext('2d', { willReadFrequently: true });

    // Read source pixels
    const srcImgData = srcCtx.getImageData(0, 0, width, height);
    const srcData = srcImgData.data;

    // Create target buffer
    const outImgData = tgtCtx.createImageData(width, height);
    const outData = outImgData.data;

    const { lutR, lutG, lutB } = this.generateToneLUT();

    // Enhancements blend for color
    const blendEnhance = (val, enhVal) => {
      const intensity = (this.settings.autoEnhance || 0) / 100;
      return val + (enhVal || 0) * intensity;
    };

    const enh = this.computedEnhance || {};
    const vibrance = blendEnhance(this.settings.vibrance, enh.vibrance);
    const saturation = blendEnhance(this.settings.saturation, enh.saturation);
    const satMultiplier = (saturation + 100) / 100.0;
    const vibFactor = vibrance / 100.0;

    // Split toning vectors
    const sOffset = this.hslToRgbOffset(this.settings.shadowsHue, this.settings.shadowsSat);
    const hOffset = this.hslToRgbOffset(this.settings.highlightsHue, this.settings.highlightsSat);
    const balanceShift = (this.settings.splitBalance / 100.0) * 0.2;
    const splitPivot = 0.5 + balanceShift;

    // Vignette precomputations
    const vignette = this.settings.vignette;
    const hasVignette = vignette !== 0;
    const centerX = width * 0.5;
    const centerY = height * 0.5;
    const maxDist = Math.sqrt(centerX * centerX + centerY * centerY);

    // Film grain setup
    const grain = this.settings.grain;
    const hasGrain = grain > 0;
    const grainStrength = (grain / 100.0) * 40.0;

    const len = srcData.length;

    for (let i = 0; i < len; i += 4) {
      let r = srcData[i];
      let g = srcData[i + 1];
      let b = srcData[i + 2];
      const a = srcData[i + 3];

      // 1. Tone curve lookup
      r = lutR[r];
      g = lutG[g];
      b = lutB[b];

      // Luminance (Rec. 709)
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      // 2. Vibrance & Saturation
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const satLevel = maxC === 0 ? 0 : (maxC - minC) / 255.0;

      // Vibrance selectively boosts low-saturated colors without blowing out skin tones
      let effectiveSat = satMultiplier;
      if (vibFactor !== 0) {
        effectiveSat += vibFactor * (1.0 - satLevel) * 0.9;
      }

      if (effectiveSat !== 1.0) {
        r = luma + (r - luma) * effectiveSat;
        g = luma + (g - luma) * effectiveSat;
        b = luma + (b - luma) * effectiveSat;
      }

      // 3. Split Toning
      if (sOffset[0] || sOffset[1] || sOffset[2] || hOffset[0] || hOffset[1] || hOffset[2]) {
        const normLuma = luma / 255.0;
        if (normLuma < splitPivot) {
          const w = (splitPivot - normLuma) / splitPivot;
          r += sOffset[0] * w;
          g += sOffset[1] * w;
          b += sOffset[2] * w;
        } else {
          const w = (normLuma - splitPivot) / (1.0 - splitPivot);
          r += hOffset[0] * w;
          g += hOffset[1] * w;
          b += hOffset[2] * w;
        }
      }

      // 4. Vignette
      if (hasVignette) {
        const pixelIdx = i / 4;
        const px = pixelIdx % width;
        const py = Math.floor(pixelIdx / width);
        const dx = px - centerX;
        const dy = py - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy) / maxDist;
        if (dist > 0.3) {
          const vFactor = Math.pow((dist - 0.3) / 0.7, 2.0);
          if (vignette < 0) {
            // Dark vignette
            const mult = 1.0 + (vignette / 100.0) * vFactor * 0.85;
            r *= mult;
            g *= mult;
            b *= mult;
          } else {
            // White vignette
            const add = (vignette / 100.0) * vFactor * 120.0;
            r += add;
            g += add;
            b += add;
          }
        }
      }

      // 5. Film Grain
      if (hasGrain) {
        const noise = (Math.random() - 0.5) * grainStrength;
        r += noise;
        g += noise;
        b += noise;
      }

      outData[i] = r < 0 ? 0 : r > 255 ? 255 : r;
      outData[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      outData[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      outData[i + 3] = a;
    }

    tgtCtx.putImageData(outImgData, 0, 0);

    // 6. Sharpen & Clarity post-convolution passes if enabled
    const sharpen = blendEnhance(this.settings.sharpen, enh.sharpen);
    const clarity = blendEnhance(this.settings.clarity, enh.clarity);

    if (sharpen > 0 || clarity > 0) {
      this.applyConvolutionFilters(targetCanvas, sharpen, clarity);
    }
  }

  /**
   * Applies high-pass clarity (local contrast) and unsharp mask sharpening
   */
  applyConvolutionFilters(canvas, sharpenAmount, clarityAmount) {
    if (sharpenAmount <= 0 && clarityAmount <= 0) return;
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const imgData = ctx.getImageData(0, 0, width, height);
    const src = imgData.data;
    const copy = new Uint8ClampedArray(src);

    const sWeight = (sharpenAmount / 100.0) * 0.7;
    const cWeight = (clarityAmount / 100.0) * 0.5;

    // Convolution kernel: Center (1 + 4k), Neighbors (-k)
    const k = sWeight * 0.5 + cWeight * 0.25;

    for (let y = 1; y < height - 1; y++) {
      const rowOffset = y * width * 4;
      const topOffset = (y - 1) * width * 4;
      const botOffset = (y + 1) * width * 4;

      for (let x = 1; x < width - 1; x++) {
        const idx = rowOffset + x * 4;
        const leftIdx = rowOffset + (x - 1) * 4;
        const rightIdx = rowOffset + (x + 1) * 4;
        const topIdx = topOffset + x * 4;
        const botIdx = botOffset + x * 4;

        for (let c = 0; c < 3; c++) {
          const center = copy[idx + c];
          const neighborSum = copy[leftIdx + c] + copy[rightIdx + c] + copy[topIdx + c] + copy[botIdx + c];
          const val = center * (1 + 4 * k) - neighborSum * k;
          src[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }
}
