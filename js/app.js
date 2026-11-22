/**
 * Lumina Photo Editor - Main Application Controller
 * Adobe Lightroom Pro inspired experience, client-side real-time rendering.
 */

import { ImageProcessor } from './engine/image-processor.js';
import { BlurEngine } from './engine/blur-engine.js';
import { CropTool } from './engine/crop-tool.js';
import { Histogram } from './engine/histogram.js';
import { Exporter } from './engine/exporter.js';
import { PRESETS } from './presets.js';
import { SampleImages } from './samples.js';

class LuminaApp {
  constructor() {
    // Engine instances
    this.processor = new ImageProcessor();
    this.blur = new BlurEngine();
    this.crop = new CropTool();
    this.exporter = new Exporter();

    // DOM Elements
    this.mainCanvas = document.getElementById('mainCanvas');
    this.canvasContainer = document.getElementById('canvasContainer');
    this.canvasViewport = document.getElementById('canvasViewport');
    this.emptyState = document.getElementById('emptyState');
    this.fileInput = document.getElementById('fileInput');

    // Intermediate rendering canvases
    this.sourceImage = null;
    this.croppedCanvas = document.createElement('canvas');
    this.processedCanvas = document.createElement('canvas');
    this.originalCroppedCanvas = document.createElement('canvas'); // For Before/After compare

    // Histogram
    this.histogramCanvas = document.getElementById('histogramCanvas');
    this.histogram = new Histogram(this.histogramCanvas);

    // Viewport & Zoom state
    this.zoomLevel = 1.0;
    this.panX = 0;
    this.panY = 0;
    this.isPanning = false;
    this.panStart = { x: 0, y: 0 };
    this.isFitToScreen = true;

    // Before / After Split Compare state
    this.splitCompareActive = false;
    this.splitDividerPos = 0.5; // 0 to 1
    this.isDraggingDivider = false;
    this.holdCompareActive = false;

    // History (Undo / Redo)
    this.history = [];
    this.historyIndex = -1;
    this.maxHistory = 30;

    // Active tool / panel
    this.activeRailTool = 'edit';
    this.isCropOverlayVisible = false;

    // Animation frame flag
    this.needsRender = false;

    this.init();
  }

  init() {
    this.setupEventListeners();
    this.renderPresetsList();
    this.setupCropOverlay();
    this.setupSplitSlider();
    this.updateControlsFromSettings();

    // Load initial sample portrait so user sees immediate results
    this.loadSample('portrait');
  }

  // =========================================================================
  // State & History Management
  // =========================================================================

  pushHistoryState(actionName = 'Adjustment') {
    // Trim future history if we are in the middle of stack
    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }

    const snapshot = {
      actionName,
      processorSettings: JSON.parse(JSON.stringify(this.processor.settings)),
      blurSettings: {
        enabled: this.blur.enabled,
        mode: this.blur.mode,
        blurRadius: this.blur.blurRadius,
        feather: this.blur.feather,
        bokehBoost: this.blur.bokehBoost,
        invertMask: this.blur.invertMask,
        showMaskOverlay: this.blur.showMaskOverlay,
        radialFocus: { ...this.blur.radialFocus },
        linearFocus: { ...this.blur.linearFocus }
      },
      cropSettings: {
        aspectRatio: this.crop.aspectRatio,
        rotationAngle: this.crop.rotationAngle,
        rotateSteps: this.crop.rotateSteps,
        flipH: this.crop.flipH,
        flipV: this.crop.flipV,
        cropRect: { ...this.crop.cropRect }
      }
    };

    this.history.push(snapshot);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    } else {
      this.historyIndex++;
    }

    this.updateUndoRedoButtons();
  }

  undo() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this.applyHistorySnapshot(this.history[this.historyIndex]);
      this.showToast(`Undo: ${this.history[this.historyIndex].actionName}`);
    }
  }

  redo() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this.applyHistorySnapshot(this.history[this.historyIndex]);
      this.showToast(`Redo: ${this.history[this.historyIndex].actionName}`);
    }
  }

  applyHistorySnapshot(snapshot) {
    this.processor.settings = JSON.parse(JSON.stringify(snapshot.processorSettings));

    this.blur.enabled = snapshot.blurSettings.enabled;
    this.blur.mode = snapshot.blurSettings.mode;
    this.blur.blurRadius = snapshot.blurSettings.blurRadius;
    this.blur.feather = snapshot.blurSettings.feather;
    this.blur.bokehBoost = snapshot.blurSettings.bokehBoost;
    this.blur.invertMask = snapshot.blurSettings.invertMask;
    this.blur.showMaskOverlay = snapshot.blurSettings.showMaskOverlay;
    this.blur.radialFocus = { ...snapshot.blurSettings.radialFocus };
    this.blur.linearFocus = { ...snapshot.blurSettings.linearFocus };

    this.crop.aspectRatio = snapshot.cropSettings.aspectRatio;
    this.crop.rotationAngle = snapshot.cropSettings.rotationAngle;
    this.crop.rotateSteps = snapshot.cropSettings.rotateSteps;
    this.crop.flipH = snapshot.cropSettings.flipH;
    this.crop.flipV = snapshot.cropSettings.flipV;
    this.crop.cropRect = { ...snapshot.cropSettings.cropRect };

    this.updateControlsFromSettings();
    this.invalidateGeometry();
    this.updateUndoRedoButtons();
  }

  updateUndoRedoButtons() {
    const undoBtn = document.getElementById('undoBtn');
    const redoBtn = document.getElementById('redoBtn');
    if (undoBtn) undoBtn.disabled = this.historyIndex <= 0;
    if (redoBtn) redoBtn.disabled = this.historyIndex >= this.history.length - 1;
  }

  resetAll() {
    if (!this.sourceImage) return;
    this.processor.reset();
    this.blur.reset();
    this.crop.reset();
    this.updateControlsFromSettings();
    this.invalidateGeometry();
    this.pushHistoryState('Reset All Adjustments');
    this.showToast('Reset all adjustments to default');
  }

  // =========================================================================
  // Image Loading & Pipelines
  // =========================================================================

  loadImage(file) {
    if (!file || !file.type.startsWith('image/')) {
      this.showToast('Please select a valid image file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        this.setImageSource(img, file.name);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  loadSample(sampleType) {
    let canvas = null;
    let name = 'sample-portrait';
    if (sampleType === 'portrait') {
      canvas = SampleImages.createPortrait();
      name = 'Sample Portrait';
    } else {
      canvas = SampleImages.createLandscape();
      name = 'Sample Sunset';
    }

    const img = new Image();
    img.onload = () => {
      this.setImageSource(img, name);
    };
    img.src = canvas.toDataURL();
  }

  setImageSource(img, filename = 'image') {
    this.sourceImage = img;
    this.exporter.filename = filename;
    this.emptyState.style.display = 'none';
    this.canvasContainer.style.display = 'inline-block';

    // Reset settings
    this.processor.reset();
    this.blur.reset();
    this.crop.reset();

    // Auto analyze histogram for smart auto-enhancement
    this.processor.analyzeAutoEnhance(img);

    this.history = [];
    this.historyIndex = -1;
    this.pushHistoryState('Load Image');

    this.invalidateGeometry();
    this.fitCanvasToViewport();
    this.showToast(`Loaded: ${filename}`);
  }

  /**
   * Called when Crop, Rotation, Straighten or Flip changes.
   * Re-renders the transformed base image.
   */
  invalidateGeometry() {
    if (!this.sourceImage) return;
    this.crop.applyTransform(this.sourceImage, this.croppedCanvas);

    // Also update original cropped canvas for compare slider
    const prevRot = this.crop.rotationAngle;
    const prevSteps = this.crop.rotateSteps;
    const prevH = this.crop.flipH;
    const prevV = this.crop.flipV;
    const prevRect = { ...this.crop.cropRect };

    this.crop.applyTransform(this.sourceImage, this.originalCroppedCanvas);

    // If AI background blur is active, run segmentation on the transformed canvas
    if (this.blur.enabled && this.blur.mode === 'ai') {
      this.blur.runAiSegmentation(this.croppedCanvas).then(() => {
        this.requestRender();
      });
    }

    this.requestRender();
  }

  /**
   * Request render with requestAnimationFrame for smooth 60fps interaction
   */
  requestRender() {
    if (this.needsRender) return;
    this.needsRender = true;
    requestAnimationFrame(() => {
      this.render();
      this.needsRender = false;
    });
  }

  /**
   * Master Render Pass:
   * 1. Cropped Canvas -> ImageProcessor -> Processed Canvas
   * 2. Processed Canvas -> BlurEngine -> Display Canvas
   * 3. Handle Split Compare & Hold Compare overlays
   * 4. Update live RGB Histogram
   */
  render() {
    if (!this.sourceImage || this.croppedCanvas.width === 0) return;

    const width = this.croppedCanvas.width;
    const height = this.croppedCanvas.height;

    this.mainCanvas.width = width;
    this.mainCanvas.height = height;

    const mainCtx = this.mainCanvas.getContext('2d');

    // Case 1: Hold Compare is active (\ key) -> show pure unedited original
    if (this.holdCompareActive) {
      mainCtx.drawImage(this.originalCroppedCanvas, 0, 0);
      return;
    }

    // 1. Color and Light pass
    this.processor.process(this.croppedCanvas, this.processedCanvas);

    // 2. Background Blur & Feathering pass
    this.blur.apply(this.processedCanvas, this.mainCanvas);

    // 3. Before / After Split Slider View
    if (this.splitCompareActive) {
      const splitX = Math.round(width * this.splitDividerPos);

      // Draw original unedited on the left slice
      mainCtx.save();
      mainCtx.beginPath();
      mainCtx.rect(0, 0, splitX, height);
      mainCtx.clip();
      mainCtx.drawImage(this.originalCroppedCanvas, 0, 0);
      mainCtx.restore();

      // Draw vertical divider bar
      mainCtx.save();
      mainCtx.strokeStyle = '#ffffff';
      mainCtx.lineWidth = Math.max(2, Math.round(width * 0.002));
      mainCtx.shadowColor = 'rgba(0,0,0,0.8)';
      mainCtx.shadowBlur = 8;
      mainCtx.beginPath();
      mainCtx.moveTo(splitX, 0);
      mainCtx.lineTo(splitX, height);
      mainCtx.stroke();
      mainCtx.restore();
    }

    // 4. Update Histogram
    this.histogram.update(this.mainCanvas);

    // Update crop overlay position if crop is active
    if (this.isCropOverlayVisible) {
      this.updateCropOverlayUI();
    }
  }

  // =========================================================================
  // Viewport & Zoom Controls
  // =========================================================================

  fitCanvasToViewport() {
    if (!this.sourceImage) return;
    const vpRect = this.canvasViewport.getBoundingClientRect();
    const padding = 40;
    const availW = vpRect.width - padding;
    const availH = vpRect.height - padding;

    const scaleW = availW / this.croppedCanvas.width;
    const scaleH = availH / this.croppedCanvas.height;
    this.zoomLevel = Math.min(scaleW, scaleH, 1.0);
    this.panX = 0;
    this.panY = 0;
    this.isFitToScreen = true;
    this.applyCanvasTransform();
  }

  setZoom(level) {
    this.zoomLevel = Math.max(0.1, Math.min(level, 4.0));
    this.isFitToScreen = false;
    this.applyCanvasTransform();
  }

  applyCanvasTransform() {
    this.canvasContainer.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoomLevel})`;
    const zoomBadge = document.getElementById('zoomLevelBadge');
    if (zoomBadge) {
      zoomBadge.textContent = `${Math.round(this.zoomLevel * 100)}%`;
    }
  }

  // =========================================================================
  // Crop Tool UI & Overlay
  // =========================================================================

  setupCropOverlay() {
    const cropBox = document.getElementById('cropBox');
    if (!cropBox) return;

    let isDragging = false;
    let dragType = null;
    let startX = 0, startY = 0;
    let startRect = null;

    const onPointerDown = (e) => {
      e.stopPropagation();
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startRect = { ...this.crop.cropRect };

      const handle = e.target.getAttribute('data-handle');
      dragType = handle || 'move';

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    };

    const onPointerMove = (e) => {
      if (!isDragging) return;
      const dxPix = (e.clientX - startX) / (this.croppedCanvas.width * this.zoomLevel);
      const dyPix = (e.clientY - startY) / (this.croppedCanvas.height * this.zoomLevel);

      let { x, y, width, height } = startRect;

      if (dragType === 'move') {
        x = Math.max(0, Math.min(1.0 - width, x + dxPix));
        y = Math.max(0, Math.min(1.0 - height, y + dyPix));
      } else {
        if (dragType.includes('r')) width = Math.max(0.1, Math.min(1.0 - x, width + dxPix));
        if (dragType.includes('b')) height = Math.max(0.1, Math.min(1.0 - y, height + dyPix));
        if (dragType.includes('l')) {
          const newW = Math.max(0.1, width - dxPix);
          x = Math.max(0, x + (width - newW));
          width = newW;
        }
        if (dragType.includes('t')) {
          const newH = Math.max(0.1, height - dyPix);
          y = Math.max(0, y + (height - newH));
          height = newH;
        }
      }

      this.crop.cropRect = { x, y, width, height };
      this.updateCropOverlayUI();
    };

    const onPointerUp = () => {
      if (isDragging) {
        isDragging = false;
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        this.invalidateGeometry();
        this.pushHistoryState('Crop Box Adjust');
      }
    };

    cropBox.addEventListener('pointerdown', onPointerDown);
  }

  updateCropOverlayUI() {
    const cropBox = document.getElementById('cropBox');
    const overlay = document.getElementById('cropOverlay');
    if (!cropBox || !overlay) return;

    if (!this.isCropOverlayVisible) {
      overlay.style.display = 'none';
      return;
    }

    overlay.style.display = 'block';
    const r = this.crop.cropRect;
    cropBox.style.left = `${r.x * 100}%`;
    cropBox.style.top = `${r.y * 100}%`;
    cropBox.style.width = `${r.width * 100}%`;
    cropBox.style.height = `${r.height * 100}%`;
  }

  toggleCropTool(force) {
    this.isCropOverlayVisible = typeof force === 'boolean' ? force : !this.isCropOverlayVisible;
    const cropOverlay = document.getElementById('cropOverlay');
    const cropRailBtn = document.getElementById('railCropBtn');

    if (this.isCropOverlayVisible) {
      cropOverlay.style.display = 'block';
      if (cropRailBtn) cropRailBtn.classList.add('active');
      this.openAccordionSection('cropAccordion');
      this.updateCropOverlayUI();
    } else {
      cropOverlay.style.display = 'none';
      if (cropRailBtn) cropRailBtn.classList.remove('active');
    }
  }

  // =========================================================================
  // Before / After Split Slider
  // =========================================================================

  setupSplitSlider() {
    const divider = document.getElementById('splitDivider');
    if (!divider) return;

    const onPointerDown = (e) => {
      e.stopPropagation();
      this.isDraggingDivider = true;
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    };

    const onPointerMove = (e) => {
      if (!this.isDraggingDivider) return;
      const rect = this.mainCanvas.getBoundingClientRect();
      const clientX = e.clientX;
      const pos = (clientX - rect.left) / rect.width;
      this.splitDividerPos = Math.max(0.05, Math.min(0.95, pos));
      divider.style.left = `${this.splitDividerPos * 100}%`;
      this.requestRender();
    };

    const onPointerUp = () => {
      if (this.isDraggingDivider) {
        this.isDraggingDivider = false;
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
      }
    };

    divider.addEventListener('pointerdown', onPointerDown);
  }

  toggleSplitCompare() {
    this.splitCompareActive = !this.splitCompareActive;
    const splitBtn = document.getElementById('splitCompareBtn');
    const divider = document.getElementById('splitDivider');
    const beforeLabel = document.getElementById('splitLabelBefore');
    const afterLabel = document.getElementById('splitLabelAfter');

    if (this.splitCompareActive) {
      if (splitBtn) splitBtn.classList.add('active');
      if (divider) divider.style.display = 'block';
      if (beforeLabel) beforeLabel.style.display = 'block';
      if (afterLabel) afterLabel.style.display = 'block';
      if (divider) divider.style.left = '50%';
      this.splitDividerPos = 0.5;
    } else {
      if (splitBtn) splitBtn.classList.remove('active');
      if (divider) divider.style.display = 'none';
      if (beforeLabel) beforeLabel.style.display = 'none';
      if (afterLabel) afterLabel.style.display = 'none';
    }

    this.requestRender();
  }

  // =========================================================================
  // Presets Rendering & Selection
  // =========================================================================

  renderPresetsList() {
    const container = document.getElementById('presetsGrid');
    if (!container) return;

    container.innerHTML = '';
    PRESETS.forEach(preset => {
      const card = document.createElement('div');
      card.className = 'preset-card';
      card.id = `preset-${preset.id}`;

      // Color badge based on category
      card.innerHTML = `
        <div class="preset-thumbnail" style="background: radial-gradient(circle, #2a2e3d 0%, #15161c 100%);">
          <span class="preset-badge">${preset.category}</span>
        </div>
        <div class="preset-info">
          <div class="preset-name">${preset.name}</div>
          <div class="preset-desc">${preset.description}</div>
        </div>
      `;

      card.addEventListener('click', () => {
        this.applyPreset(preset);
      });

      container.appendChild(card);
    });
  }

  applyPreset(preset) {
    if (!preset) return;

    // Apply settings
    Object.keys(preset.settings).forEach(key => {
      if (key in this.processor.settings) {
        this.processor.settings[key] = preset.settings[key];
      }
    });

    // Mark preset card active
    document.querySelectorAll('.preset-card').forEach(c => c.classList.remove('active'));
    const activeCard = document.getElementById(`preset-${preset.id}`);
    if (activeCard) activeCard.classList.add('active');

    this.updateControlsFromSettings();
    this.requestRender();
    this.pushHistoryState(`Preset: ${preset.name}`);
    this.showToast(`Applied preset: ${preset.name}`);
  }

  // =========================================================================
  // Sync UI Sliders & Inputs from Internal Settings
  // =========================================================================

  updateControlsFromSettings() {
    // 1. Processor Sliders
    Object.keys(this.processor.settings).forEach(key => {
      const slider = document.getElementById(`slider-${key}`);
      const valDisplay = document.getElementById(`val-${key}`);
      if (slider && valDisplay) {
        const val = this.processor.settings[key];
        slider.value = val;
        valDisplay.textContent = val > 0 && ['exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temp', 'tint', 'vibrance', 'saturation'].includes(key) ? `+${val}` : val;
      }
    });

    // 2. Blur Controls
    const blurToggle = document.getElementById('blurEnableToggle');
    if (blurToggle) blurToggle.checked = this.blur.enabled;

    const blurSlider = document.getElementById('slider-blurRadius');
    const blurVal = document.getElementById('val-blurRadius');
    if (blurSlider && blurVal) {
      blurSlider.value = this.blur.blurRadius;
      blurVal.textContent = `${this.blur.blurRadius}px`;
    }

    const featherSlider = document.getElementById('slider-feather');
    const featherVal = document.getElementById('val-feather');
    if (featherSlider && featherVal) {
      featherSlider.value = this.blur.feather;
      featherVal.textContent = `${this.blur.feather}px`;
    }

    const bokehSlider = document.getElementById('slider-bokehBoost');
    const bokehVal = document.getElementById('val-bokehBoost');
    if (bokehSlider && bokehVal) {
      bokehSlider.value = this.blur.bokehBoost;
      bokehVal.textContent = `${this.blur.bokehBoost}%`;
    }

    const invertToggle = document.getElementById('blurInvertToggle');
    if (invertToggle) invertToggle.checked = this.blur.invertMask;

    const showMaskToggle = document.getElementById('blurShowMaskToggle');
    if (showMaskToggle) showMaskToggle.checked = this.blur.showMaskOverlay;

    // Blur mode buttons
    document.querySelectorAll('.blur-mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-mode') === this.blur.mode);
    });

    // 3. Crop & Rotation Sliders
    const straightSlider = document.getElementById('slider-straighten');
    const straightVal = document.getElementById('val-straighten');
    if (straightSlider && straightVal) {
      straightSlider.value = this.crop.rotationAngle;
      straightVal.textContent = `${this.crop.rotationAngle}°`;
    }

    // Aspect ratio buttons
    document.querySelectorAll('.aspect-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-aspect') === this.crop.aspectRatio);
    });
  }

  // =========================================================================
  // Event Listeners Binding
  // =========================================================================

  setupEventListeners() {
    // 1. File Upload & Drag-and-Drop
    if (this.fileInput) {
      this.fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
          this.loadImage(e.target.files[0]);
        }
      });
    }

    const openFileBtn = document.getElementById('openFileBtn');
    if (openFileBtn) {
      openFileBtn.addEventListener('click', () => this.fileInput.click());
    }

    // Drag and drop onto viewport
    const vp = this.canvasViewport;
    ['dragenter', 'dragover'].forEach(name => {
      vp.addEventListener(name, (e) => {
        e.preventDefault();
        this.emptyState.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach(name => {
      vp.addEventListener(name, (e) => {
        e.preventDefault();
        this.emptyState.classList.remove('dragover');
      });
    });

    vp.addEventListener('drop', (e) => {
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        this.loadImage(e.dataTransfer.files[0]);
      }
    });

    // 2. Sample Image Buttons
    document.querySelectorAll('.sample-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-sample');
        this.loadSample(type);
      });
    });

    // 3. Toolbar Buttons (Undo, Redo, Reset, Compare, Zoom)
    const undoBtn = document.getElementById('undoBtn');
    if (undoBtn) undoBtn.addEventListener('click', () => this.undo());

    const redoBtn = document.getElementById('redoBtn');
    if (redoBtn) redoBtn.addEventListener('click', () => this.redo());

    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', () => this.resetAll());

    const splitBtn = document.getElementById('splitCompareBtn');
    if (splitBtn) splitBtn.addEventListener('click', () => this.toggleSplitCompare());

    const holdCompareBtn = document.getElementById('holdCompareBtn');
    if (holdCompareBtn) {
      const startHold = () => { this.holdCompareActive = true; this.requestRender(); };
      const endHold = () => { this.holdCompareActive = false; this.requestRender(); };
      holdCompareBtn.addEventListener('pointerdown', startHold);
      window.addEventListener('pointerup', endHold);
    }

    // Zoom buttons
    const zoomInBtn = document.getElementById('zoomInBtn');
    const zoomOutBtn = document.getElementById('zoomOutBtn');
    const zoomFitBtn = document.getElementById('zoomFitBtn');

    if (zoomInBtn) zoomInBtn.addEventListener('click', () => this.setZoom(this.zoomLevel * 1.25));
    if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => this.setZoom(this.zoomLevel / 1.25));
    if (zoomFitBtn) zoomFitBtn.addEventListener('click', () => this.fitCanvasToViewport());

    // Mouse Wheel Zoom
    this.canvasViewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.12 : 0.88;
      this.setZoom(this.zoomLevel * zoomFactor);
    }, { passive: false });

    // Viewport Panning (Middle click or Spacebar + drag)
    this.canvasViewport.addEventListener('pointerdown', (e) => {
      // If clicking directly on main canvas in Radial Blur mode, set blur focal center!
      if (this.blur.enabled && this.blur.mode === 'radial' && e.target === this.mainCanvas) {
        const rect = this.mainCanvas.getBoundingClientRect();
        this.blur.radialFocus.x = (e.clientX - rect.left) / rect.width;
        this.blur.radialFocus.y = (e.clientY - rect.top) / rect.height;
        this.requestRender();
        this.pushHistoryState('Set Bokeh Focal Center');
        return;
      }

      if (e.button === 1 || e.shiftKey || this.isFitToScreen === false) {
        this.isPanning = true;
        this.panStart = { x: e.clientX - this.panX, y: e.clientY - this.panY };
        this.canvasViewport.classList.add('panning');
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (this.isPanning) {
        this.panX = e.clientX - this.panStart.x;
        this.panY = e.clientY - this.panStart.y;
        this.applyCanvasTransform();
      }
    });

    window.addEventListener('pointerup', () => {
      if (this.isPanning) {
        this.isPanning = false;
        this.canvasViewport.classList.remove('panning');
      }
    });

    // 4. Sliders Live Input
    this.setupSliders();

    // 5. Auto Enhance Card
    const autoEnhanceBtn = document.getElementById('autoEnhanceBtn');
    if (autoEnhanceBtn) {
      autoEnhanceBtn.addEventListener('click', () => {
        if (!this.sourceImage) return;
        const current = this.processor.settings.autoEnhance;
        const nextVal = current > 0 ? 0 : 100;
        this.processor.settings.autoEnhance = nextVal;
        this.updateControlsFromSettings();
        this.requestRender();
        this.pushHistoryState('Toggle Auto-Enhance');
        this.showToast(nextVal > 0 ? '✨ Auto-Enhance Applied' : 'Auto-Enhance Reset');
      });
    }

    // Auto White Balance Button
    const autoWbBtn = document.getElementById('autoWbBtn');
    if (autoWbBtn) {
      autoWbBtn.addEventListener('click', () => {
        if (!this.sourceImage) return;
        const enh = this.processor.analyzeAutoEnhance(this.croppedCanvas);
        this.processor.settings.temp = enh.temp;
        this.processor.settings.tint = enh.tint;
        this.updateControlsFromSettings();
        this.requestRender();
        this.pushHistoryState('Auto White Balance');
        this.showToast('⚖️ Auto White Balance Applied');
      });
    }

    // 6. Background Blur Specific Controls
    this.setupBlurControls();

    // 7. Crop & Transform Specific Controls
    this.setupCropControls();

    // 8. Accordions
    this.setupAccordions();

    // 9. Inspector Tab Switching (Edit vs Presets)
    this.setupInspectorTabs();

    // 10. Export Modal
    this.setupExportModal();

    // 11. Left Rail Tool Buttons
    this.setupLeftRail();

    // 12. Mobile Bottom Bar
    this.setupMobileBar();

    // 13. Keyboard Shortcuts
    this.setupKeyboardShortcuts();
  }

  setupSliders() {
    // All numeric adjustment sliders
    const sliderKeys = [
      'exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks',
      'temp', 'tint', 'vibrance', 'saturation',
      'shadowsHue', 'shadowsSat', 'highlightsHue', 'highlightsSat', 'splitBalance',
      'clarity', 'dehaze', 'vignette', 'sharpen', 'grain', 'autoEnhance'
    ];

    sliderKeys.forEach(key => {
      const slider = document.getElementById(`slider-${key}`);
      const valDisplay = document.getElementById(`val-${key}`);
      if (!slider) return;

      slider.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        this.processor.settings[key] = val;
        if (valDisplay) {
          valDisplay.textContent = val > 0 && ['exposure', 'brightness', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temp', 'tint', 'vibrance', 'saturation'].includes(key) ? `+${val}` : val;
        }
        this.requestRender();
      });

      // Commit to history on release
      slider.addEventListener('change', () => {
        this.pushHistoryState(`Adjust ${key}`);
      });

      // Double click to reset slider to default
      if (valDisplay) {
        valDisplay.addEventListener('dblclick', () => {
          const defVal = this.processor.defaultSettings[key];
          this.processor.settings[key] = defVal;
          slider.value = defVal;
          valDisplay.textContent = defVal;
          this.requestRender();
          this.pushHistoryState(`Reset ${key}`);
        });
      }
    });
  }

  setupBlurControls() {
    const blurToggle = document.getElementById('blurEnableToggle');
    if (blurToggle) {
      blurToggle.addEventListener('change', (e) => {
        this.blur.enabled = e.target.checked;
        if (this.blur.enabled && this.blur.mode === 'ai') {
          this.blur.runAiSegmentation(this.croppedCanvas).then(() => {
            this.requestRender();
          });
        }
        this.requestRender();
        this.pushHistoryState('Toggle Background Blur');
        this.showToast(this.blur.enabled ? 'Bokeh Background Blur Enabled' : 'Background Blur Disabled');
      });
    }

    // Blur mode buttons
    document.querySelectorAll('.blur-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-mode');
        this.blur.mode = mode;
        this.blur.enabled = true;
        if (blurToggle) blurToggle.checked = true;

        document.querySelectorAll('.blur-mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        if (mode === 'ai') {
          this.showToast('🤖 AI Subject Detection active');
          this.blur.runAiSegmentation(this.croppedCanvas).then(() => {
            this.requestRender();
          });
        } else if (mode === 'radial') {
          this.showToast('🎯 Radial Bokeh: Click canvas to position subject focal point');
        }

        this.requestRender();
        this.pushHistoryState(`Blur Mode: ${mode}`);
      });
    });

    // Blur Radius Slider
    const blurSlider = document.getElementById('slider-blurRadius');
    const blurVal = document.getElementById('val-blurRadius');
    if (blurSlider) {
      blurSlider.addEventListener('input', (e) => {
        this.blur.blurRadius = parseFloat(e.target.value);
        if (blurVal) blurVal.textContent = `${this.blur.blurRadius}px`;
        this.requestRender();
      });
      blurSlider.addEventListener('change', () => this.pushHistoryState('Adjust Blur Radius'));
    }

    // Feather Slider
    const featherSlider = document.getElementById('slider-feather');
    const featherVal = document.getElementById('val-feather');
    if (featherSlider) {
      featherSlider.addEventListener('input', (e) => {
        this.blur.feather = parseFloat(e.target.value);
        if (featherVal) featherVal.textContent = `${this.blur.feather}px`;
        this.requestRender();
      });
      featherSlider.addEventListener('change', () => this.pushHistoryState('Adjust Feather'));
    }

    // Bokeh Highlight Boost Slider
    const bokehSlider = document.getElementById('slider-bokehBoost');
    const bokehVal = document.getElementById('val-bokehBoost');
    if (bokehSlider) {
      bokehSlider.addEventListener('input', (e) => {
        this.blur.bokehBoost = parseFloat(e.target.value);
        if (bokehVal) bokehVal.textContent = `${this.blur.bokehBoost}%`;
        this.requestRender();
      });
      bokehSlider.addEventListener('change', () => this.pushHistoryState('Adjust Bokeh Boost'));
    }

    // Invert Mask Toggle
    const invertToggle = document.getElementById('blurInvertToggle');
    if (invertToggle) {
      invertToggle.addEventListener('change', (e) => {
        this.blur.invertMask = e.target.checked;
        this.requestRender();
        this.pushHistoryState('Invert Blur Mask');
      });
    }

    // Show Mask Overlay Toggle
    const showMaskToggle = document.getElementById('blurShowMaskToggle');
    if (showMaskToggle) {
      showMaskToggle.addEventListener('change', (e) => {
        this.blur.showMaskOverlay = e.target.checked;
        this.requestRender();
      });
    }
  }

  setupCropControls() {
    // Aspect Ratio Buttons
    document.querySelectorAll('.aspect-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const aspect = btn.getAttribute('data-aspect');
        this.crop.setAspectRatio(aspect, this.sourceImage.naturalWidth || this.sourceImage.width, this.sourceImage.naturalHeight || this.sourceImage.height);

        document.querySelectorAll('.aspect-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        this.toggleCropTool(true);
        this.invalidateGeometry();
        this.pushHistoryState(`Aspect Ratio: ${aspect}`);
      });
    });

    // Straighten Slider
    const straightSlider = document.getElementById('slider-straighten');
    const straightVal = document.getElementById('val-straighten');
    if (straightSlider) {
      straightSlider.addEventListener('input', (e) => {
        this.crop.rotationAngle = parseFloat(e.target.value);
        if (straightVal) straightVal.textContent = `${this.crop.rotationAngle}°`;
        this.invalidateGeometry();
      });
      straightSlider.addEventListener('change', () => this.pushHistoryState('Straighten Angle'));
    }

    // 90 Deg Rotate Buttons
    const rotCwBtn = document.getElementById('rotateCwBtn');
    const rotCcwBtn = document.getElementById('rotateCcwBtn');
    if (rotCwBtn) rotCwBtn.addEventListener('click', () => {
      this.crop.rotate90(true);
      this.invalidateGeometry();
      this.pushHistoryState('Rotate 90° CW');
    });
    if (rotCcwBtn) rotCcwBtn.addEventListener('click', () => {
      this.crop.rotate90(false);
      this.invalidateGeometry();
      this.pushHistoryState('Rotate 90° CCW');
    });

    // Flip Buttons
    const flipHBtn = document.getElementById('flipHBtn');
    const flipVBtn = document.getElementById('flipVBtn');
    if (flipHBtn) flipHBtn.addEventListener('click', () => {
      this.crop.toggleFlipH();
      this.invalidateGeometry();
      this.pushHistoryState('Flip Horizontal');
    });
    if (flipVBtn) flipVBtn.addEventListener('click', () => {
      this.crop.toggleFlipV();
      this.invalidateGeometry();
      this.pushHistoryState('Flip Vertical');
    });
  }

  setupAccordions() {
    document.querySelectorAll('.accordion-header').forEach(header => {
      header.addEventListener('click', (e) => {
        // Prevent toggle if clicking reset button
        if (e.target.classList.contains('accordion-reset-btn')) return;
        const group = header.closest('.accordion-group');
        group.classList.toggle('open');
      });
    });

    // Accordion reset section buttons
    document.querySelectorAll('.accordion-reset-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const section = btn.getAttribute('data-section');
        this.processor.resetSection(section);
        this.updateControlsFromSettings();
        this.requestRender();
        this.pushHistoryState(`Reset ${section}`);
        this.showToast(`Reset ${section} adjustments`);
      });
    });
  }

  openAccordionSection(sectionId) {
    const el = document.getElementById(sectionId);
    if (el) el.classList.add('open');
  }

  setupInspectorTabs() {
    const tabEdit = document.getElementById('tabEditBtn');
    const tabPresets = document.getElementById('tabPresetsBtn');
    const viewEdit = document.getElementById('viewEdit');
    const viewPresets = document.getElementById('viewPresets');

    if (tabEdit && tabPresets) {
      tabEdit.addEventListener('click', () => {
        tabEdit.classList.add('active');
        tabPresets.classList.remove('active');
        viewEdit.classList.add('active');
        viewPresets.classList.remove('active');
      });

      tabPresets.addEventListener('click', () => {
        tabPresets.classList.add('active');
        tabEdit.classList.remove('active');
        viewPresets.classList.add('active');
        viewEdit.classList.remove('active');
      });
    }
  }

  setupExportModal() {
    const exportOpenBtn = document.getElementById('exportModalOpenBtn');
    const modal = document.getElementById('exportModal');
    const closeBtn = document.getElementById('exportModalCloseBtn');
    const cancelBtn = document.getElementById('exportCancelBtn');
    const downloadBtn = document.getElementById('exportDownloadBtn');
    const qualitySlider = document.getElementById('exportQualitySlider');
    const qualityVal = document.getElementById('exportQualityVal');
    const filenameInput = document.getElementById('exportFilenameInput');
    const estSizeSpan = document.getElementById('exportEstimatedSize');

    const updateEstimate = () => {
      this.exporter.estimateSize(this.mainCanvas).then(sizeStr => {
        if (estSizeSpan) estSizeSpan.textContent = sizeStr;
      });
    };

    if (exportOpenBtn && modal) {
      exportOpenBtn.addEventListener('click', () => {
        if (!this.sourceImage) {
          this.showToast('Please open an image first');
          return;
        }
        if (filenameInput) filenameInput.value = this.exporter.filename;
        modal.classList.add('open');
        updateEstimate();
      });
    }

    const closeModal = () => {
      if (modal) modal.classList.remove('open');
    };

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    // Format pills
    document.querySelectorAll('.format-option-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const fmt = btn.getAttribute('data-format');
        this.exporter.format = fmt;
        document.querySelectorAll('.format-option-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        updateEstimate();
      });
    });

    // Scale pills
    document.querySelectorAll('.scale-option-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const sc = parseFloat(btn.getAttribute('data-scale'));
        this.exporter.scale = sc;
        document.querySelectorAll('.scale-option-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        updateEstimate();
      });
    });

    // Quality slider
    if (qualitySlider) {
      qualitySlider.addEventListener('input', (e) => {
        const q = parseFloat(e.target.value);
        this.exporter.quality = q;
        if (qualityVal) qualityVal.textContent = `${Math.round(q * 100)}%`;
        updateEstimate();
      });
    }

    // Download action
    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        const name = filenameInput ? filenameInput.value.trim() : 'lumina-photo';
        this.exporter.export(this.mainCanvas, name);
        closeModal();
        this.showToast(`Exported ${name}.${this.exporter.format.toUpperCase()}`);
      });
    }
  }

  setupLeftRail() {
    const railCrop = document.getElementById('railCropBtn');
    const railPresets = document.getElementById('railPresetsBtn');
    const railLight = document.getElementById('railLightBtn');
    const railColor = document.getElementById('railColorBtn');
    const railBlur = document.getElementById('railBlurBtn');

    if (railCrop) railCrop.addEventListener('click', () => this.toggleCropTool());

    if (railPresets) railPresets.addEventListener('click', () => {
      document.getElementById('tabPresetsBtn').click();
    });

    if (railLight) railLight.addEventListener('click', () => {
      document.getElementById('tabEditBtn').click();
      this.openAccordionSection('lightAccordion');
    });

    if (railColor) railColor.addEventListener('click', () => {
      document.getElementById('tabEditBtn').click();
      this.openAccordionSection('colorAccordion');
    });

    if (railBlur) railBlur.addEventListener('click', () => {
      document.getElementById('tabEditBtn').click();
      this.openAccordionSection('blurAccordion');
    });
  }

  setupMobileBar() {
    const sidebar = document.getElementById('inspectorSidebar');
    document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-target');

        document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        if (target === 'crop') {
          this.toggleCropTool();
        } else if (target === 'presets') {
          sidebar.classList.add('mobile-open');
          document.getElementById('tabPresetsBtn').click();
        } else {
          sidebar.classList.add('mobile-open');
          document.getElementById('tabEditBtn').click();
          this.openAccordionSection(`${target}Accordion`);
        }
      });
    });

    // Close mobile sheet when tapping canvas
    this.canvasViewport.addEventListener('click', () => {
      if (window.innerWidth <= 900) {
        sidebar.classList.remove('mobile-open');
      }
    });
  }

  setupKeyboardShortcuts() {
    window.addEventListener('keydown', (e) => {
      // Don't trigger if typing in an input
      if (e.target.tagName === 'INPUT') return;

      const ctrlOrCmd = e.ctrlKey || e.metaKey;

      if (ctrlOrCmd && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
      } else if (ctrlOrCmd && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        this.redo();
      } else if (ctrlOrCmd && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        this.fileInput.click();
      } else if (ctrlOrCmd && e.key.toLowerCase() === 's') {
        e.preventDefault();
        document.getElementById('exportModalOpenBtn').click();
      } else if (e.key === '\\') {
        // Hold to compare
        this.holdCompareActive = true;
        this.requestRender();
      } else if (e.key.toLowerCase() === 'c') {
        this.toggleCropTool();
      } else if (e.key.toLowerCase() === 'o') {
        // Toggle ruby red mask overlay
        this.blur.showMaskOverlay = !this.blur.showMaskOverlay;
        const showMaskToggle = document.getElementById('blurShowMaskToggle');
        if (showMaskToggle) showMaskToggle.checked = this.blur.showMaskOverlay;
        this.requestRender();
      } else if (e.key === '0') {
        this.fitCanvasToViewport();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === '\\') {
        this.holdCompareActive = false;
        this.requestRender();
      }
    });
  }

  showToast(message) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 250);
    }, 2400);
  }
}

// Instantiate on DOM load
window.addEventListener('DOMContentLoaded', () => {
  window.luminaApp = new LuminaApp();
});
