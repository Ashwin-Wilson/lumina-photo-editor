# Lumina Photo Editor — Lightroom Pro Web

A modern, high-performance, client-side web image editing application built to replicate Adobe Lightroom's pro desktop and mobile editing experience. Runs 100% in the user's browser with zero backend requirements.

---

## 🌟 Key Features

### 1. 🤖 Background Blur & Bokeh (Lens Blur)
- **AI Subject Detection**: Automatically isolates foreground human subjects using neural network segmentation (with instant edge-aware color saliency fallback).
- **Radial Portrait Bokeh**: Tap or drag anywhere on the canvas to place a focal subject point with natural depth-of-field falloff.
- **Linear / Tilt-Shift**: Miniature effect with adjustable focus plane height and angle.
- **Custom Brush Mask**: Paint or erase blur masks manually.
- **Feathering Control**: Adjust edge softness/feather slider (0–60px) to seamlessly blend subject contours into creamy background bokeh without harsh cutouts.
- **Specular Highlight Boost**: Emulates real fast prime lenses (f/1.2–f/1.8) by boosting out-of-focus highlights into luminous bokeh circles.
- **Mask Inspector**: Press `O` or toggle "Show Mask" for a ruby-red mask overlay just like in Adobe Lightroom & Photoshop.

### 2. ✨ Smart Image Enhancer
- **Auto-Enhance**: Real-time histogram analysis that intelligently stretches dynamic range, lifts underexposed shadows, controls highlights, and boosts micro-contrast (clarity).
- **Intensity Slider**: Dial the enhancement strength from 0% to 100%.
- **Auto White Balance**: One-click chromatic balance correction.

### 3. ☀️ Light & Tone Adjustments
- **Exposure**: Compensates exposure values without color distortion.
- **Contrast**: Smooth S-curve midtone contrast.
- **Highlights & Shadows**: Recovers blown-out highlights and lifts crushed shadows.
- **Whites & Blacks**: Sets white point and black point thresholds.
- **Brightness**: General linear luminance boost.

### 4. 🎨 Color & Color Grading (Split Toning)
- **Temperature & Tint**: True Kelvin warmth / coolness and green / magenta tint balance.
- **Vibrance & Saturation**: Smart vibrance selectively boosts muted colors while protecting human skin tones.
- **Split Toning**: Independent Hue & Saturation controls for Shadows and Highlights with a Toning Balance slider.

### 5. 📐 Crop & Geometry
- **Aspect Ratios**: Free, Original, 1:1 (Square), 4:3, 3:2 (DSLR), 16:9, 9:16 (Stories/Reels), 5:4.
- **Interactive 8-Handle Crop Box**: Draggable handles with dark outer mask and Rule-of-Thirds composition grid.
- **Straighten**: -45° to +45° continuous rotation slider.
- **90° Step Rotations**: Clockwise & Counter-Clockwise.
- **Flip**: Horizontal and Vertical mirroring.

### 6. 🪄 Effects & Detail
- **Clarity**: High-pass local contrast enhancement.
- **Dehaze**: Atmospheric haze removal and contrast recovery.
- **Vignette**: Radial corner darkening or white vignette.
- **Sharpening**: Unsharp masking convolution kernel.
- **Film Grain**: Authentic analog film grain simulation.

### 7. 📊 Live Real-Time RGB & Luma Histogram
- Dynamic multi-channel curve rendering (Red, Green, Blue, Luminance).
- Real-time Shadow Clipping and Highlight Clipping alert indicators.

### 8. 🖼️ Curated Lightroom Presets
Includes 10 built-in professional looks:
- *Vivid & Punchy*, *Teal & Orange*, *Moody Film*, *Matte Monochrome*, *Crisp Portrait*, *Golden Hour*, *Vintage Polaroid*, *Cyberpunk Neon*, *Dramatic HDR*.

### 9. 💾 Export Options
- **Formats**: PNG (Lossless), JPEG / JPG, WEBP, and pure client-side PDF document.
- **Quality Slider**: 10% to 100% compression for JPEG/WEBP.
- **Resolution Scaling**: 100% (Original), 75%, 50%, 200% (2x Super-Resolution).
- **Offline PDF Engine**: Direct client-side PDF 1.4 binary builder that formats images with proper margins.

### 10. 📱 Responsive Lightroom UI
- **Desktop**: Multi-rail layout with central viewport, pan/zoom, before/after compare slider, and pro inspector sidebar.
- **Mobile**: Responsive bottom navigation bar with slide-up control drawer and touch-friendly sliders.

---

## 🚀 How to Run Locally

Because the application is 100% client-side (HTML5, ES Modules, CSS3, Canvas2D), no server installation or build step is needed:

```bash
# Navigate to project folder
cd /home/ashwin/.gemini/antigravity/scratch/lumina-photo-editor

# Start any static local server:
python3 -m http.server 3000
```

Then open your browser at `http://localhost:3000`.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + Z` / `Cmd + Z` | Undo last adjustment |
| `Ctrl + Y` / `Cmd + Shift + Z` | Redo |
| `Ctrl + O` | Open image file |
| `Ctrl + S` | Open Export modal |
| `\` | Hold to view unedited original |
| `O` | Toggle ruby-red mask overlay |
| `C` | Toggle Crop & Geometry tool |
| `0` | Fit image to viewport |
