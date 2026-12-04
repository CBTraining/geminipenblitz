/**
 * Android Retrowave Perspective Grid & Flowing Light-Lines Canvas
 * Replaces the starry sky backdrop with an Android-themed cyber-retrowave horizon:
 * - 3D perspective wireframe grid with subtle side terrain waves
 * - Sweeping luminous waveform ribbons across the upper horizon
 * - Minimalist sliced retrowave horizon halo in Android Green & Teal
 * - Glowing data pulses racing along the perspective grid rails
 * - Smooth cursor parallax and interactive grid glow
 */
export class RetrowaveGridBackground {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');

    // Official Android Enterprise dark-mode retrowave palette
    this.palette = {
      androidGreen: { r: 52,  g: 168, b: 83  }, // #34A853 (Android / Google Green 500)
      limeAccent:   { r: 198, g: 255, b: 0   }, // #C6FF00 (Android Green Accent)
      androidBlue:  { r: 66,  g: 133, b: 244 }, // #4285F4 (Android / Google Blue 500)
      lightGreen:   { r: 232, g: 245, b: 233 }, // #E8F5E9 (Android Light Green 50)
      deepSurface:  { r: 32,  g: 33,  b: 36  }  // #202124 (Android / Google Black 900)
    };

    this.mouse = { x: -9999, y: -9999, nx: 0, ny: 0, hover: false };
    this.parallaxX = 0;
    this.parallaxY = 0;
    this.targetParallaxX = 0;
    this.targetParallaxY = 0;

    this.isRunning = true;
    this.rafId = null;
    this.startTime = performance.now();
    this.lastFrameTime = this.startTime;
    this.scrollOffset = 0;
    this.introDuration = 1200;

    this.prefersReducedMotion = window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.pulses = [];
    this.ribbons = [];

    this.init();
  }

  init() {
    this.resize();
    this.initRibbons();
    this.initPulses();

    window.addEventListener('resize', () => {
      this.resize();
      this.initPulses();
    }, { passive: true });

    window.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const canvasX = e.clientX - rect.left;
      const canvasY = e.clientY - rect.top;
      this.mouse.x = canvasX;
      this.mouse.y = canvasY;
      this.mouse.hover = canvasY >= 0 && canvasY <= rect.height;

      const nx = ((canvasX / Math.max(1, rect.width)) - 0.5) * 2;
      const ny = ((canvasY / Math.max(1, rect.height)) - 0.5) * 2;
      this.mouse.nx = Math.max(-1, Math.min(1, nx));
      this.mouse.ny = Math.max(-1, Math.min(1, ny));

      this.targetParallaxX = -this.mouse.nx * Math.min(this.width * 0.055, 72);
      this.targetParallaxY = -this.mouse.ny * Math.min(this.height * 0.032, 24);
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
      this.mouse.hover = false;
      this.mouse.x = -9999;
      this.mouse.y = -9999;
      this.targetParallaxX = 0;
      this.targetParallaxY = 0;
    });

    // Pause animation loop when offscreen or tab hidden for battery efficiency
    if ('IntersectionObserver' in window) {
      this.observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          this.setRunning(entry.isIntersecting && !document.hidden);
        });
      }, { rootMargin: '120px' });
      this.observer.observe(this.canvas);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.setRunning(false);
      } else {
        const rect = this.canvas.getBoundingClientRect();
        const inView = rect.bottom > 0 && rect.top < window.innerHeight;
        this.setRunning(inView);
      }
    });

    this.animate();
  }

  resize() {
    this.width = this.canvas.clientWidth || window.innerWidth;
    this.height = this.canvas.clientHeight || 560;
    this.isMobile = this.width < 768;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
  }

  initRibbons() {
    const { androidGreen, limeAccent, androidBlue, lightGreen } = this.palette;
    this.ribbons = [
      { yFactor: 0.20, amp: 20, freq: 0.0023, speed: 0.42, phase: 0.2,  width: 1.0,  alpha: 0.24, color: androidBlue },
      { yFactor: 0.27, amp: 26, freq: 0.0030, speed: -0.36, phase: 1.4, width: 1.35, alpha: 0.36, color: androidGreen },
      { yFactor: 0.34, amp: 17, freq: 0.0039, speed: 0.54, phase: 2.7,  width: 1.0,  alpha: 0.22, color: androidBlue },
      { yFactor: 0.41, amp: 24, freq: 0.0026, speed: 0.34, phase: 3.9,  width: 1.5,  alpha: 0.40, color: androidGreen },
      { yFactor: 0.48, amp: 15, freq: 0.0035, speed: -0.46, phase: 5.1, width: 1.2,  alpha: 0.26, color: limeAccent },
      { yFactor: 0.545, amp: 10, freq: 0.0045, speed: 0.60, phase: 0.9, width: 1.15, alpha: 0.28, color: lightGreen }
    ];
  }

  initPulses() {
    const count = this.isMobile ? 7 : 14;
    const halfCols = this.isMobile ? 9 : 16;
    const colors = [
      this.palette.androidGreen,
      this.palette.limeAccent,
      this.palette.androidBlue,
      this.palette.lightGreen
    ];

    this.pulses = [];
    for (let i = 0; i < count; i++) {
      this.pulses.push(this.createPulse(halfCols, colors, true));
    }
  }

  createPulse(halfCols, colors, randomStart = false) {
    const col = Math.floor(Math.random() * (halfCols * 2 + 1)) - halfCols;
    const inward = Math.random() < 0.32;
    const zMin = 1.4;
    const zMax = 26;
    return {
      col,
      z: randomStart ? (zMin + Math.random() * (zMax - zMin)) : (inward ? zMin : zMax),
      speed: (inward ? 1 : -1) * (4.2 + Math.random() * 5.8),
      length: 1.4 + Math.random() * 2.4,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 0.55 + Math.random() * 0.4
    };
  }

  getTerrainElevation(wx, wz) {
    const corridor = Math.max(0, Math.abs(wx) - 2.4);
    if (corridor <= 0) return 0;

    const ridgeMask = Math.min(1, corridor / 6.0);
    const ridgeCurve = ridgeMask * ridgeMask;
    const worldZ = wz + this.scrollOffset;

    const waveA = Math.sin(wx * 0.46 + worldZ * 0.24) * 0.5 + 0.5;
    const waveB = Math.cos(wx * 0.28 - worldZ * 0.31 + 1.2) * 0.5 + 0.5;
    return ridgeCurve * (waveA * 0.9 + waveB * 0.65) * 1.15;
  }

  projectGridPoint(wx, wz, vpX, vpY, focalX, scaleY) {
    const camHeight = 2.65;
    const elev = this.getTerrainElevation(wx, wz);
    const invZ = 1 / wz;
    return {
      x: vpX + wx * focalX * invZ,
      y: vpY + (camHeight - elev) * scaleY * invZ,
      elev
    };
  }

  render(now, dt) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);

    const elapsed = now - this.startTime;
    const rawIntro = Math.min(1, elapsed / this.introDuration);
    const introEase = 1 - Math.pow(1 - rawIntro, 3);
    const timeSec = elapsed * 0.001;

    // Smooth forward motion through the grid
    const gridSpeed = this.prefersReducedMotion ? 0.15 : 1.75;
    this.scrollOffset += dt * gridSpeed;

    const vpX = w * 0.5 + this.parallaxX;
    const vpY = h * 0.61 + this.parallaxY;

    // 1. Atmospheric Android Green 500 & Blue 500 Horizon Backdrop Glow
    this.drawAtmosphere(ctx, w, h, vpX, vpY, introEase);

    // 2. Minimalist Sliced Retrowave Horizon Halo
    this.drawHorizonHalo(ctx, w, h, vpX, vpY, timeSec, introEase);

    // 3. Sweeping Luminous Waveform Lines above the Horizon
    this.drawSkyRibbons(ctx, w, h, vpX, vpY, timeSec, introEase);

    // 4. 3D Perspective Retrowave Grid Floor + Rolling Side Ridges
    this.drawPerspectiveGrid(ctx, w, h, vpX, vpY, introEase);

    // 5. Glowing Data Pulses racing along the Grid Rails
    this.drawRailPulses(ctx, w, h, vpX, vpY, dt, introEase);

    // 6. Crisp Glowing Horizon Laser Line
    this.drawHorizonLine(ctx, w, vpX, vpY, timeSec, introEase);
  }

  drawAtmosphere(ctx, w, h, vpX, vpY, introEase) {
    const { androidGreen, androidBlue, deepSurface } = this.palette;

    // Deep Android dark-mode atmospheric sky dome
    const skyGrad = ctx.createRadialGradient(
      vpX, vpY, 0,
      vpX, vpY, Math.max(w * 0.62, h * 0.85)
    );
    skyGrad.addColorStop(0, `rgba(${androidGreen.r}, ${androidGreen.g}, ${androidGreen.b}, ${(0.22 * introEase).toFixed(4)})`);
    skyGrad.addColorStop(0.32, `rgba(${androidBlue.r}, ${androidBlue.g}, ${androidBlue.b}, ${(0.11 * introEase).toFixed(4)})`);
    skyGrad.addColorStop(0.62, `rgba(${deepSurface.r}, ${deepSurface.g}, ${deepSurface.b}, ${(0.28 * introEase).toFixed(4)})`);
    skyGrad.addColorStop(1, 'rgba(12, 14, 16, 0)');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal horizon band glow
    const bandHeight = h * 0.22;
    const bandGrad = ctx.createLinearGradient(0, vpY - bandHeight, 0, vpY + bandHeight * 0.65);
    bandGrad.addColorStop(0, 'rgba(52, 168, 83, 0)');
    bandGrad.addColorStop(0.6, `rgba(52, 168, 83, ${(0.10 * introEase).toFixed(4)})`);
    bandGrad.addColorStop(1, 'rgba(32, 33, 36, 0)');
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, vpY - bandHeight, w, bandHeight * 1.65);
  }

  drawHorizonHalo(ctx, w, h, vpX, vpY, timeSec, introEase) {
    const radius = Math.min(w * 0.175, h * 0.30);
    const pulse = 1 + Math.sin(timeSec * 1.1) * 0.018;
    const r = radius * pulse * (0.85 + 0.15 * introEase);
    const cy = vpY + r * 0.05;

    // Draw sliced retrowave semicircle cleanly via band clipping
    const sunGrad = ctx.createLinearGradient(vpX, cy - r, vpX, vpY);
    sunGrad.addColorStop(0, `rgba(198, 255, 0, ${(0.20 * introEase).toFixed(4)})`);
    sunGrad.addColorStop(0.45, `rgba(52, 168, 83, ${(0.22 * introEase).toFixed(4)})`);
    sunGrad.addColorStop(1, `rgba(66, 133, 244, ${(0.08 * introEase).toFixed(4)})`);

    ctx.save();
    ctx.beginPath();
    ctx.arc(vpX, cy, r, Math.PI, 0, false);
    ctx.lineTo(vpX + r, vpY);
    ctx.lineTo(vpX - r, vpY);
    ctx.closePath();
    ctx.clip();

    const splitStart = vpY - r * 0.56;
    ctx.fillStyle = sunGrad;
    ctx.fillRect(vpX - r - 2, cy - r - 2, r * 2 + 4, Math.max(0, splitStart - (cy - r - 2)));

    const bandCount = 7;
    const bandSpan = vpY - splitStart;
    for (let i = 0; i < bandCount; i++) {
      const t0 = i / bandCount;
      const t1 = (i + 1) / bandCount;
      const gapRatio = 0.14 + t0 * 0.44;
      const yTop = splitStart + t0 * bandSpan;
      const yBottom = splitStart + (t1 - (t1 - t0) * gapRatio) * bandSpan;
      if (yBottom > yTop) {
        ctx.fillStyle = sunGrad;
        ctx.fillRect(vpX - r - 2, yTop, r * 2 + 4, yBottom - yTop);
      }
    }
    ctx.restore();

    // Crisp outer rim arc strictly above the horizon
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, vpY);
    ctx.clip();
    ctx.beginPath();
    ctx.arc(vpX, cy, r, Math.PI, 0, false);
    ctx.strokeStyle = `rgba(198, 255, 0, ${(0.32 * introEase).toFixed(4)})`;
    ctx.lineWidth = 1.25;
    ctx.stroke();
    ctx.restore();
  }

  drawSkyRibbons(ctx, w, h, vpX, vpY, timeSec, introEase) {
    const stepX = this.isMobile ? 20 : 12;
    const motionScale = this.prefersReducedMotion ? 0.1 : 1.0;

    for (let i = 0; i < this.ribbons.length; i++) {
      const rb = this.ribbons[i];
      const baseY = h * rb.yFactor + this.parallaxY * (0.35 + i * 0.08);
      const c = rb.color;

      // Edge-faded horizontal gradient so lines dissolve organically at viewport edges
      const lineGrad = ctx.createLinearGradient(0, 0, w, 0);
      const peakAlpha = (rb.alpha * introEase).toFixed(4);
      const midAlpha = (rb.alpha * 0.55 * introEase).toFixed(4);
      lineGrad.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);
      lineGrad.addColorStop(0.14, `rgba(${c.r}, ${c.g}, ${c.b}, ${midAlpha})`);
      lineGrad.addColorStop(0.5, `rgba(${c.r}, ${c.g}, ${c.b}, ${peakAlpha})`);
      lineGrad.addColorStop(0.86, `rgba(${c.r}, ${c.g}, ${c.b}, ${midAlpha})`);
      lineGrad.addColorStop(1, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);

      ctx.beginPath();
      for (let x = 0; x <= w + stepX; x += stepX) {
        const dxCenter = (x - vpX) / Math.max(1, w * 0.5);
        // Subtle calm center dip around the hero logo, richer waves toward the flanks
        const envelope = 0.55 + 0.45 * Math.min(1, Math.abs(dxCenter));
        const wave =
          Math.sin(x * rb.freq + timeSec * rb.speed * motionScale + rb.phase) * rb.amp * envelope +
          Math.cos(x * rb.freq * 0.55 - timeSec * rb.speed * 0.6 * motionScale + i) * (rb.amp * 0.42);

        // Subtle interactive cursor deflection
        let cursorLift = 0;
        if (this.mouse.hover) {
          const distX = x - this.mouse.x;
          const distY = baseY + wave - this.mouse.y;
          const dist = Math.hypot(distX, distY);
          if (dist < 160) {
            cursorLift = (1 - dist / 160) * (distY >= 0 ? 12 : -12);
          }
        }

        const y = Math.min(vpY - 3, baseY + wave + cursorLift);
        if (x === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }

      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = rb.width;
      ctx.stroke();
    }
  }

  drawPerspectiveGrid(ctx, w, h, vpX, vpY, introEase) {
    const { androidGreen, androidBlue, limeAccent, lightGreen } = this.palette;
    const focalX = Math.max(w * 0.52, h * 0.92);
    const scaleY = h * 0.36;

    const halfCols = this.isMobile ? 10 : 18;
    const zNear = 1.15;
    const zFar = 28;
    const zFrac = this.scrollOffset % 1;

    ctx.save();
    // Clip cleanly below the horizon (with small headroom for rolling side ridges)
    ctx.beginPath();
    ctx.rect(0, vpY - h * 0.14, w, h - (vpY - h * 0.14));
    ctx.clip();

    // A. Horizontal depth lines scrolling forward toward the camera
    const rowCount = this.isMobile ? 22 : 28;
    for (let r = 1; r <= rowCount; r++) {
      const wz = r - zFrac;
      if (wz < zNear || wz > zFar) continue;

      const depthT = 1 - (wz - zNear) / (zFar - zNear); // 0 at horizon -> 1 near camera
      const alpha = Math.pow(depthT, 0.72) * 0.62 * introEase;
      if (alpha < 0.01) continue;

      // Blend from Android Blue 500 near horizon into Android Green 500 in foreground
      const cr = Math.round(androidBlue.r + (androidGreen.r - androidBlue.r) * depthT);
      const cg = Math.round(androidBlue.g + (androidGreen.g - androidBlue.g) * depthT);
      const cb = Math.round(androidBlue.b + (androidGreen.b - androidBlue.b) * depthT);

      ctx.beginPath();
      const colStep = this.isMobile ? 1 : 0.5;
      let started = false;
      for (let wx = -halfCols; wx <= halfCols; wx += colStep) {
        const pt = this.projectGridPoint(wx, wz, vpX, vpY, focalX, scaleY);
        if (!started) {
          ctx.moveTo(pt.x, pt.y);
          started = true;
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(4)})`;
      ctx.lineWidth = 0.75 + depthT * 1.15;
      ctx.stroke();
    }

    // B. Longitudinal perspective rays fanning from the vanishing point
    const zSamples = this.isMobile ? 14 : 20;
    for (let col = -halfCols; col <= halfCols; col++) {
      const isCenterCorridor = Math.abs(col) <= 2;
      const edgeFade = Math.max(0.24, 1 - Math.abs(col) / (halfCols + 2));

      const rayGrad = ctx.createLinearGradient(0, vpY, 0, h);
      const baseAlpha = (isCenterCorridor ? 0.66 : 0.50) * edgeFade * introEase;
      rayGrad.addColorStop(0, `rgba(${androidBlue.r}, ${androidBlue.g}, ${androidBlue.b}, ${(baseAlpha * 0.20).toFixed(4)})`);
      rayGrad.addColorStop(0.32, `rgba(${androidGreen.r}, ${androidGreen.g}, ${androidGreen.b}, ${(baseAlpha * 0.90).toFixed(4)})`);
      rayGrad.addColorStop(0.84, `rgba(${limeAccent.r}, ${limeAccent.g}, ${limeAccent.b}, ${(baseAlpha * 0.72).toFixed(4)})`);
      rayGrad.addColorStop(1, `rgba(${androidGreen.r}, ${androidGreen.g}, ${androidGreen.b}, ${(baseAlpha * 0.25).toFixed(4)})`);

      ctx.beginPath();
      for (let s = 0; s <= zSamples; s++) {
        const u = s / zSamples;
        const wz = zNear * Math.pow(zFar / zNear, u);
        const pt = this.projectGridPoint(col, wz, vpX, vpY, focalX, scaleY);
        if (s === 0) {
          ctx.moveTo(pt.x, pt.y);
        } else {
          ctx.lineTo(pt.x, pt.y);
        }
      }
      ctx.strokeStyle = rayGrad;
      ctx.lineWidth = isCenterCorridor ? 1.25 : 0.95;
      ctx.stroke();
    }

    // C. Interactive cursor highlight on nearby grid intersections (desktop)
    if (this.mouse.hover && !this.isMobile && this.mouse.y > vpY - 40) {
      const radius = 155;
      for (let r = 2; r <= 18; r++) {
        const wz = r - zFrac;
        if (wz < zNear) continue;
        for (let col = -halfCols; col <= halfCols; col++) {
          const pt = this.projectGridPoint(col, wz, vpX, vpY, focalX, scaleY);
          if (pt.x < -20 || pt.x > w + 20 || pt.y < vpY - 40 || pt.y > h + 20) continue;
          const dist = Math.hypot(pt.x - this.mouse.x, pt.y - this.mouse.y);
          if (dist < radius) {
            const strength = (1 - dist / radius) * introEase;
            const dotR = 1.6 + strength * 2.8;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${limeAccent.r}, ${limeAccent.g}, ${limeAccent.b}, ${(strength * 0.85).toFixed(3)})`;
            ctx.fill();
          }
        }
      }
    }

    ctx.restore();
  }

  drawRailPulses(ctx, w, h, vpX, vpY, dt, introEase) {
    const focalX = Math.max(w * 0.52, h * 0.92);
    const scaleY = h * 0.36;
    const halfCols = this.isMobile ? 9 : 16;
    const zNear = 1.2;
    const zFar = 26;
    const speedScale = this.prefersReducedMotion ? 0.15 : 1.0;
    const colors = [
      this.palette.androidGreen,
      this.palette.limeAccent,
      this.palette.androidBlue,
      this.palette.lightGreen
    ];

    for (let i = 0; i < this.pulses.length; i++) {
      const p = this.pulses[i];
      p.z += p.speed * dt * speedScale;

      if (p.z < zNear || p.z > zFar + p.length) {
        this.pulses[i] = this.createPulse(halfCols, colors, false);
        continue;
      }

      const headZ = Math.max(zNear, Math.min(zFar, p.z));
      const tailZ = Math.max(zNear, Math.min(zFar, p.z - Math.sign(p.speed) * p.length));
      if (Math.abs(headZ - tailZ) < 0.05) continue;

      const head = this.projectGridPoint(p.col, headZ, vpX, vpY, focalX, scaleY);
      const tail = this.projectGridPoint(p.col, tailZ, vpX, vpY, focalX, scaleY);

      const depthFade = Math.min(1, (zFar - headZ) / 8) * Math.min(1, (headZ - zNear) / 1.5);
      const alpha = p.alpha * depthFade * introEase;
      if (alpha <= 0.02) continue;

      const c = p.color;
      const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      grad.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);
      grad.addColorStop(0.65, `rgba(${c.r}, ${c.g}, ${c.b}, ${(alpha * 0.78).toFixed(4)})`);
      grad.addColorStop(1, `rgba(232, 245, 233, ${alpha.toFixed(4)})`);

      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1.2, (1 - headZ / zFar) * 2.8);
      ctx.lineCap = 'round';
      ctx.stroke();

      // Bright leading spark
      ctx.beginPath();
      ctx.arc(head.x, head.y, Math.max(1.2, (1 - headZ / zFar) * 2.4), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(232, 245, 233, ${(alpha * 0.95).toFixed(4)})`;
      ctx.fill();
    }
  }

  drawHorizonLine(ctx, w, vpX, vpY, timeSec, introEase) {
    const { androidGreen, limeAccent, androidBlue, lightGreen } = this.palette;

    // Soft bloom pass
    const bloomGrad = ctx.createLinearGradient(0, 0, w, 0);
    bloomGrad.addColorStop(0, 'rgba(52, 168, 83, 0)');
    bloomGrad.addColorStop(0.2, `rgba(${androidBlue.r}, ${androidBlue.g}, ${androidBlue.b}, ${(0.32 * introEase).toFixed(4)})`);
    bloomGrad.addColorStop(0.5, `rgba(${androidGreen.r}, ${androidGreen.g}, ${androidGreen.b}, ${(0.64 * introEase).toFixed(4)})`);
    bloomGrad.addColorStop(0.8, `rgba(${androidBlue.r}, ${androidBlue.g}, ${androidBlue.b}, ${(0.32 * introEase).toFixed(4)})`);
    bloomGrad.addColorStop(1, 'rgba(52, 168, 83, 0)');

    ctx.beginPath();
    ctx.moveTo(0, vpY);
    ctx.lineTo(w, vpY);
    ctx.strokeStyle = bloomGrad;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Crisp core laser line
    const coreGrad = ctx.createLinearGradient(0, 0, w, 0);
    coreGrad.addColorStop(0, 'rgba(52, 168, 83, 0)');
    coreGrad.addColorStop(0.16, `rgba(${androidGreen.r}, ${androidGreen.g}, ${androidGreen.b}, ${(0.72 * introEase).toFixed(4)})`);
    coreGrad.addColorStop(0.5, `rgba(${limeAccent.r}, ${limeAccent.g}, ${limeAccent.b}, ${(0.88 * introEase).toFixed(4)})`);
    coreGrad.addColorStop(0.84, `rgba(${androidGreen.r}, ${androidGreen.g}, ${androidGreen.b}, ${(0.72 * introEase).toFixed(4)})`);
    coreGrad.addColorStop(1, 'rgba(52, 168, 83, 0)');

    ctx.beginPath();
    ctx.moveTo(0, vpY);
    ctx.lineTo(w, vpY);
    ctx.strokeStyle = coreGrad;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Seamless traveling shimmer highlight stroked strictly along the horizon line
    if (!this.prefersReducedMotion) {
      const sweepSpan = w * 0.16;
      const sweepX = ((timeSec * 0.16) % 1.4 - 0.2) * w;
      const shimmerGrad = ctx.createLinearGradient(sweepX - sweepSpan, vpY, sweepX + sweepSpan, vpY);
      shimmerGrad.addColorStop(0, 'rgba(232, 245, 233, 0)');
      shimmerGrad.addColorStop(0.5, `rgba(${lightGreen.r}, ${lightGreen.g}, ${lightGreen.b}, ${(0.88 * introEase).toFixed(4)})`);
      shimmerGrad.addColorStop(1, 'rgba(232, 245, 233, 0)');

      ctx.beginPath();
      ctx.moveTo(sweepX - sweepSpan, vpY);
      ctx.lineTo(sweepX + sweepSpan, vpY);
      ctx.strokeStyle = shimmerGrad;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    // Center horizon anchor flare
    ctx.save();
    ctx.translate(vpX, vpY);
    ctx.scale(1, 0.28);
    const flareR = Math.min(w * 0.24, 260);
    const centerFlare = ctx.createRadialGradient(0, 0, 0, 0, 0, flareR);
    centerFlare.addColorStop(0, `rgba(${limeAccent.r}, ${limeAccent.g}, ${limeAccent.b}, ${(0.34 * introEase).toFixed(4)})`);
    centerFlare.addColorStop(0.42, `rgba(${androidGreen.r}, ${androidGreen.g}, ${androidGreen.b}, ${(0.18 * introEase).toFixed(4)})`);
    centerFlare.addColorStop(1, 'rgba(52, 168, 83, 0)');
    ctx.fillStyle = centerFlare;
    ctx.beginPath();
    ctx.arc(0, 0, flareR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  animate() {
    if (!this.isRunning) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) * 0.001));
    this.lastFrameTime = now;

    this.parallaxX += (this.targetParallaxX - this.parallaxX) * 0.06;
    this.parallaxY += (this.targetParallaxY - this.parallaxY) * 0.06;

    this.render(now, dt);

    this.rafId = requestAnimationFrame(() => this.animate());
  }

  setRunning(running) {
    if (this.isRunning === running) return;
    this.isRunning = running;
    if (running) {
      this.lastFrameTime = performance.now();
      this.animate();
    } else if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}
