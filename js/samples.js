/**
 * Lumina Photo Editor - Built-in High-Resolution Sample Image Generators
 * Allows immediate interactive testing of Background Blur, Lighting, Color Grading, etc.
 */

export class SampleImages {
  /**
   * Generates a detailed portrait test image (great for background blur & skin tone grading)
   */
  static createPortrait(width = 1200, height = 1500) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // 1. Background: Warm bokeh lights & textured interior wall
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#1c1e28');
    bgGrad.addColorStop(0.5, '#2c3345');
    bgGrad.addColorStop(1, '#181b22');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Decorative background bokeh circles (simulating out-of-focus background fairy lights)
    const bokehSpots = [
      { x: 0.15, y: 0.25, r: 90, color: 'rgba(251, 191, 36, 0.45)' },
      { x: 0.85, y: 0.2, r: 120, color: 'rgba(244, 114, 182, 0.35)' },
      { x: 0.9, y: 0.45, r: 85, color: 'rgba(96, 165, 250, 0.4)' },
      { x: 0.1, y: 0.65, r: 110, color: 'rgba(52, 211, 153, 0.35)' },
      { x: 0.25, y: 0.12, r: 60, color: 'rgba(251, 146, 60, 0.4)' },
      { x: 0.78, y: 0.72, r: 95, color: 'rgba(167, 139, 250, 0.35)' }
    ];

    bokehSpots.forEach(b => {
      ctx.beginPath();
      ctx.arc(b.x * width, b.y * height, b.r, 0, Math.PI * 2);
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 40;
      ctx.fill();
    });
    ctx.shadowBlur = 0;

    // 2. Foreground Subject: Elegant Portrait Figure
    const cx = width * 0.5;
    const cy = height * 0.52;

    // Shoulders / Torso
    ctx.beginPath();
    ctx.ellipse(cx, height * 0.88, width * 0.38, height * 0.32, 0, 0, Math.PI * 2);
    const torsoGrad = ctx.createLinearGradient(cx - 200, 0, cx + 200, 0);
    torsoGrad.addColorStop(0, '#1e293b');
    torsoGrad.addColorStop(0.5, '#334155');
    torsoGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = torsoGrad;
    ctx.fill();

    // Neck
    ctx.beginPath();
    ctx.rect(cx - width * 0.08, cy + height * 0.12, width * 0.16, height * 0.16);
    ctx.fillStyle = '#f0b08e';
    ctx.fill();

    // Neck shadow
    ctx.beginPath();
    ctx.ellipse(cx, cy + height * 0.18, width * 0.09, height * 0.035, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(180, 83, 9, 0.25)';
    ctx.fill();

    // Face / Head
    ctx.beginPath();
    ctx.ellipse(cx, cy, width * 0.19, height * 0.21, 0, 0, Math.PI * 2);
    const skinGrad = ctx.createRadialGradient(cx - width * 0.05, cy - height * 0.05, 10, cx, cy, width * 0.22);
    skinGrad.addColorStop(0, '#fcd3ba');
    skinGrad.addColorStop(0.7, '#f5af89');
    skinGrad.addColorStop(1, '#df8f63');
    ctx.fillStyle = skinGrad;
    ctx.fill();

    // Cheeks blush
    ctx.beginPath();
    ctx.ellipse(cx - width * 0.1, cy + height * 0.03, width * 0.05, height * 0.03, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(cx + width * 0.1, cy + height * 0.03, width * 0.05, height * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    const eyeY = cy - height * 0.02;
    [-width * 0.075, width * 0.075].forEach(eyeX => {
      // White of eye
      ctx.beginPath();
      ctx.ellipse(cx + eyeX, eyeY, width * 0.035, height * 0.018, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Iris
      ctx.beginPath();
      ctx.arc(cx + eyeX, eyeY, width * 0.018, 0, Math.PI * 2);
      ctx.fillStyle = '#0284c7'; // Vibrant Blue Iris
      ctx.fill();

      // Pupil
      ctx.beginPath();
      ctx.arc(cx + eyeX, eyeY, width * 0.009, 0, Math.PI * 2);
      ctx.fillStyle = '#09090b';
      ctx.fill();

      // Eye catchlight (specular reflection)
      ctx.beginPath();
      ctx.arc(cx + eyeX - 4, eyeY - 4, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Upper lash line
      ctx.beginPath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#27272a';
      ctx.arc(cx + eyeX, eyeY + 2, width * 0.036, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();

      // Eyebrow
      ctx.beginPath();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#451a03';
      ctx.arc(cx + eyeX, eyeY - height * 0.032, width * 0.045, Math.PI * 1.1, Math.PI * 1.8);
      ctx.stroke();
    });

    // Nose
    ctx.beginPath();
    ctx.strokeStyle = '#c27854';
    ctx.lineWidth = 2.5;
    ctx.moveTo(cx, eyeY);
    ctx.lineTo(cx - 3, cy + height * 0.05);
    ctx.lineTo(cx + 8, cy + height * 0.052);
    ctx.stroke();

    // Lips
    const lipY = cy + height * 0.1;
    ctx.beginPath();
    ctx.ellipse(cx, lipY, width * 0.055, height * 0.02, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#e11d48';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(cx, lipY - 3, width * 0.045, height * 0.012, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f43f5e';
    ctx.fill();

    // Hair
    ctx.beginPath();
    ctx.arc(cx, cy - height * 0.06, width * 0.22, Math.PI * 0.85, Math.PI * 2.15);
    ctx.lineWidth = width * 0.08;
    ctx.strokeStyle = '#3b1d11';
    ctx.stroke();

    // Hair curls falling around shoulders
    ctx.beginPath();
    ctx.ellipse(cx - width * 0.21, cy + height * 0.08, width * 0.08, height * 0.22, 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#27130a';
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(cx + width * 0.21, cy + height * 0.08, width * 0.08, height * 0.22, -0.2, 0, Math.PI * 2);
    ctx.fill();

    return canvas;
  }

  /**
   * Generates a scenic landscape sunset test image
   */
  static createLandscape(width = 1600, height = 1000) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, height * 0.65);
    sky.addColorStop(0, '#1e1b4b');
    sky.addColorStop(0.3, '#701a75');
    sky.addColorStop(0.65, '#ea580c');
    sky.addColorStop(0.85, '#f59e0b');
    sky.addColorStop(1, '#fef08a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height * 0.65);

    // Glowing Sun
    const sunX = width * 0.62;
    const sunY = height * 0.48;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 70, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 80;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Distant mountain range
    ctx.beginPath();
    ctx.moveTo(0, height * 0.65);
    ctx.lineTo(width * 0.18, height * 0.38);
    ctx.lineTo(width * 0.36, height * 0.52);
    ctx.lineTo(width * 0.58, height * 0.32);
    ctx.lineTo(width * 0.78, height * 0.5);
    ctx.lineTo(width, height * 0.4);
    ctx.lineTo(width, height * 0.65);
    ctx.closePath();
    ctx.fillStyle = '#4a044e';
    ctx.fill();

    // Middle mountain range
    ctx.beginPath();
    ctx.moveTo(0, height * 0.65);
    ctx.lineTo(width * 0.28, height * 0.48);
    ctx.lineTo(width * 0.5, height * 0.58);
    ctx.lineTo(width * 0.72, height * 0.44);
    ctx.lineTo(width, height * 0.55);
    ctx.lineTo(width, height * 0.65);
    ctx.closePath();
    ctx.fillStyle = '#2e1065';
    ctx.fill();

    // Lake / Water reflection
    const water = ctx.createLinearGradient(0, height * 0.65, 0, height);
    water.addColorStop(0, '#f97316');
    water.addColorStop(0.3, '#c2410c');
    water.addColorStop(0.7, '#431407');
    water.addColorStop(1, '#0f172a');
    ctx.fillStyle = water;
    ctx.fillRect(0, height * 0.65, width, height * 0.35);

    // Sun reflection streaks
    ctx.fillStyle = 'rgba(254, 240, 138, 0.5)';
    for (let i = 0; i < 20; i++) {
      const y = height * 0.66 + i * (height * 0.016);
      const w = 40 + i * 25 + Math.random() * 20;
      ctx.fillRect(sunX - w * 0.5, y, w, 2.5);
    }

    // Pine trees on foreground shore
    ctx.fillStyle = '#052e16';
    for (let x = 0; x < width; x += 18) {
      if (Math.random() > 0.4) {
        const treeH = 50 + Math.random() * 70;
        ctx.beginPath();
        ctx.moveTo(x, height * 0.68);
        ctx.lineTo(x + 9, height * 0.68 - treeH);
        ctx.lineTo(x + 18, height * 0.68);
        ctx.closePath();
        ctx.fill();
      }
    }

    return canvas;
  }
}
