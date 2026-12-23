import {
  TAU,
  clamp,
  damp,
  easeInOutCubic,
  mulberry32,
  prefersReducedMotion,
  smoothstep,
} from './utils.js';

const HAND_BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [0, 9], [9, 10], [10, 11], [11, 12],
  [0, 13], [13, 14], [14, 15], [15, 16],
  [0, 17], [17, 18], [18, 19], [19, 20],
  [5, 9], [9, 13], [13, 17],
];

const HAND_POINTS = [
  [0.0, 0.38],
  [-0.2, 0.26], [-0.4, 0.15], [-0.58, 0.05], [-0.7, -0.06],
  [-0.14, 0.02], [-0.19, -0.24], [-0.21, -0.45], [-0.22, -0.62],
  [0.0, -0.04], [0.0, -0.32], [0.0, -0.54], [0.0, -0.72],
  [0.14, -0.01], [0.17, -0.28], [0.2, -0.49], [0.22, -0.65],
  [0.26, 0.06], [0.33, -0.14], [0.38, -0.31], [0.42, -0.45],
];

const HAND_CENTER = [-0.14, -0.17];
const HAND_FINGERS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
  [17, 18, 19, 20],
];

const TOKEN_ROWS = [
  [0.3, 0.19, 0.32],
  [0.21, 0.36, 0.25],
  [0.35, 0.2, 0.3],
];

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function makeParticles() {
  const rand = mulberry32(20261232);
  const items = [];
  // 21 landmark nodes
  for (let i = 0; i < 21; i++) {
    items.push({ kind: 'node', node: i });
  }
  // 92 samples along the 23 bones
  for (let b = 0; b < HAND_BONES.length; b++) {
    for (let k = 0; k < 4; k++) {
      items.push({ kind: 'bone', bone: b, t: (k + 0.5) / 4 });
    }
  }
  return items.map((item, i) => ({
    ...item,
    seed: rand(),
    swirl: (rand() < 0.5 ? -1 : 1) * (16 + rand() * 42),
    lift: (rand() - 0.5) * 26,
    radius: 1.15 + rand() * 1.15,
  }));
}

function handAt(time) {
  const tilt = Math.sin(time * 0.8) * 0.11 - 0.1;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  return HAND_POINTS.map((raw, i) => {
    let x = raw[0] - HAND_CENTER[0];
    let y = raw[1] - HAND_CENTER[1];
    // gentle finger articulation
    for (let f = 0; f < HAND_FINGERS.length; f++) {
      const group = HAND_FINGERS[f];
      const pos = group.indexOf(i);
      if (pos <= 0) continue;
      const base = HAND_POINTS[group[0]];
      const bx = base[0] - HAND_CENTER[0];
      const by = base[1] - HAND_CENTER[1];
      const ang = 0.085 * Math.sin(time * 1.35 + f * 0.9) * (pos / 3);
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const dx = x - bx;
      const dy = y - by;
      x = bx + dx * ca - dy * sa;
      y = by + dx * sa + dy * ca;
    }
    return [x * ct - y * st, x * st + y * ct];
  });
}

function handPointsAt(time, scale) {
  return handAt(time).map(([x, y]) => [x * scale, y * scale]);
}

/**
 * Research visual: a dotted latent space for the vision group that
 * reorganizes into a signing hand and decoded language tokens for the VLM lab.
 */
export class ResearchVisual {
  constructor({ root, canvas, reduced = prefersReducedMotion() }) {
    this.root = root;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.tagA = root.querySelector('[data-rv-tag="a"]');
    this.tagB = root.querySelector('[data-rv-tag="b"]');
    this.reduced = reduced;
    this.particles = makeParticles();
    this.progress = 0;
    this.target = 0;
    this.time = 0;
    this.last = 0;
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
    this.active = false;
    this.inView = true;
    this.raf = 0;

    this._ro = new ResizeObserver(() => {
      this._resize();
      this._draw();
    });
    this._ro.observe(root);

    this._onVisibility = () => this._syncActive();
    document.addEventListener('visibilitychange', this._onVisibility);

    if ('IntersectionObserver' in window) {
      this._io = new IntersectionObserver((entries) => {
        this.inView = entries[0].isIntersecting;
        this._syncActive();
      }, { threshold: 0.02 });
      this._io.observe(root);
    }

    this._resize();
    this._draw();
    this._syncActive();
  }

  _syncActive() {
    const on = this.inView && !document.hidden;
    this.active = on;
    if (on && !this.reduced && !this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame((t) => this._tick(t));
    } else if ((!on || this.reduced) && this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }

  _resize() {
    const rect = this.root.getBoundingClientRect();
    this.w = Math.round(rect.width);
    this.h = Math.round(rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.w < 2 || this.h < 2) return;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  setProgress(p) {
    this.target = clamp(p, 0, 1);
    this.root.style.setProperty('--research-mix', this.target.toFixed(3));
    if (this.tagA) this.tagA.style.opacity = (1 - smoothstep(0.34, 0.5, this.target)).toFixed(3);
    if (this.tagB) this.tagB.style.opacity = smoothstep(0.5, 0.66, this.target).toFixed(3);
    if (this.reduced) {
      this.progress = this.target;
      this._draw();
    }
  }

  _tick(now) {
    if (!this.active) {
      this.raf = 0;
      return;
    }
    this.raf = requestAnimationFrame((t) => this._tick(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.time += dt;
    this.progress = damp(this.progress, this.target, 9, dt);
    this._draw();
  }

  _draw() {
    const { ctx, w, h } = this;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    if (this.reduced) this.time = 0;
    const time = this.time;
    const p = this.progress;
    const narrow = w < 640;
    const te = easeInOutCubic(clamp(p, 0, 1));
    const alphaA = 1 - smoothstep(0.08, 0.62, p);
    const alphaB = smoothstep(0.34, 0.9, p);

    // Layout anchors
    const sphereX = w * (narrow ? 0.3 : 0.39);
    const sphereY = h * 0.52;
    const sphereR = Math.min(h * 0.3, w * (narrow ? 0.13 : 0.095));
    const handScale = Math.min(h * 0.42, w * (narrow ? 0.24 : 0.16));
    const handX = w * (narrow ? 0.26 : 0.3);
    const handY = h * 0.54;

    const hand = handPointsAt(time, handScale).map(([x, y]) => [handX + x, handY + y]);

    if (alphaA > 0.01) {
      this._drawLatentScene(ctx, { w, h, time, alpha: alphaA, sphereX, sphereY, sphereR, narrow });
    }
    if (alphaB > 0.01) {
      this._drawHandScene(ctx, { w, h, time, alpha: alphaB, hand, handX, handY, handScale, narrow });
    }

    // Morphing dot cloud between the two scenes
    ctx.save();
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      // formation A: Fibonacci shell around the latent core
      const fy = 1 - 2 * (i + 0.5) / this.particles.length;
      const fr = Math.sqrt(Math.max(0, 1 - fy * fy));
      const phi = i * 2.399963229728653 + time * 0.32;
      const x3 = Math.cos(phi) * fr;
      const z3 = Math.sin(phi) * fr;
      const tilt = 0.34;
      const yy = fy * Math.cos(tilt) - z3 * Math.sin(tilt);
      const zz = fy * Math.sin(tilt) + z3 * Math.cos(tilt);
      const shell = 0.72 + 0.28 * pt.seed;
      const scale = 1 + zz * 0.12;
      const ax = sphereX + x3 * sphereR * shell * scale;
      const ay = sphereY + yy * sphereR * shell * scale * 0.92;

      // formation B: hand landmarks and sampled bones
      let bx, by;
      if (pt.kind === 'node') {
        [bx, by] = hand[pt.node];
      } else {
        const bone = HAND_BONES[pt.bone];
        const a = hand[bone[0]];
        const b = hand[bone[1]];
        bx = a[0] + (b[0] - a[0]) * pt.t;
        by = a[1] + (b[1] - a[1]) * pt.t;
      }

      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const arc = Math.sin(Math.PI * te);
      const curve = arc * pt.swirl;
      const x = ax + dx * te + (-dy / len) * curve;
      const y = ay + dy * te + (dx / len) * curve + arc * pt.lift;
      const alpha = 0.35 + 0.55 * pt.seed;
      const radius = pt.radius * (0.9 + 0.22 * arc);

      ctx.globalAlpha = alpha;
      ctx.fillStyle = i < 21 && te > 0.6 ? '#dbe4ff' : '#baccff';
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawLatentScene(ctx, { w, h, time, alpha, sphereX, sphereY, sphereR, narrow }) {
    ctx.save();
    ctx.globalAlpha = alpha;

    // faint orbital rings
    ctx.save();
    ctx.translate(sphereX, sphereY);
    ctx.rotate(-0.22);
    ctx.strokeStyle = 'rgba(158, 182, 255, 0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const rx = sphereR * (1.15 + i * 0.23);
      const ry = rx * (0.28 + i * 0.12);
      ctx.setLineDash(i === 1 ? [3, 7] : []);
      ctx.lineDashOffset = time * (i % 2 ? -8 : 8);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    // soft core glow
    const core = ctx.createRadialGradient(sphereX, sphereY, 0, sphereX, sphereY, sphereR * 1.15);
    core.addColorStop(0, 'rgba(126, 158, 255, 0.14)');
    core.addColorStop(0.55, 'rgba(56, 96, 210, 0.07)');
    core.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sphereX, sphereY, sphereR * 1.15, 0, TAU);
    ctx.fill();

    // two orbiting camera views aimed at the shared latent core
    const cams = [
      { x: w * (narrow ? 0.08 : 0.12), y: h * 0.43, label: 'EGO', scale: narrow ? 0.7 : 0.9 },
      { x: w * (narrow ? 0.52 : 0.68), y: h * 0.68, label: 'EXO', scale: narrow ? 0.7 : 0.9 },
    ];
    cams.forEach((cam, idx) => {
      const bob = Math.sin(time * 0.9 + idx * 2.1) * (narrow ? 2 : 4);
      const cx = cam.x;
      const cy = cam.y + bob;
      const aim = Math.atan2(sphereY - cy, sphereX - cx);
      const lensX = cx + Math.cos(aim) * 15 * cam.scale;
      const lensY = cy + Math.sin(aim) * 15 * cam.scale;
      const targetX = sphereX - Math.cos(aim) * sphereR * 0.5;
      const targetY = sphereY - Math.sin(aim) * sphereR * 0.5;

      // animated dashed sight line
      ctx.save();
      ctx.globalAlpha = alpha * 0.65;
      ctx.strokeStyle = 'rgba(147, 174, 255, 0.42)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 7]);
      ctx.lineDashOffset = -time * 18;
      ctx.beginPath();
      ctx.moveTo(lensX, lensY);
      ctx.lineTo(targetX, targetY);
      ctx.stroke();
      ctx.restore();

      // camera glyph
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(aim);
      ctx.scale(cam.scale, cam.scale);
      ctx.globalAlpha = alpha * 0.95;
      ctx.strokeStyle = 'rgba(203, 215, 255, 0.88)';
      ctx.fillStyle = 'rgba(13, 18, 32, 0.9)';
      ctx.lineWidth = 1.35;
      roundRect(ctx, -17, -10.5, 26, 21, 4.5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(12, 0, 5, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(12, 0, 1.8, 0, TAU);
      ctx.fillStyle = '#93aeff';
      ctx.fill();
      roundRect(ctx, -9, -14, 11, 4, 1.5);
      ctx.strokeStyle = 'rgba(203, 215, 255, 0.7)';
      ctx.stroke();
      // projection cone
      ctx.setLineDash([2, 4]);
      ctx.lineDashOffset = -time * 14;
      ctx.globalAlpha = alpha * 0.55;
      ctx.strokeStyle = 'rgba(147, 174, 255, 0.65)';
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(40, -15);
      ctx.moveTo(17, 0);
      ctx.lineTo(40, 15);
      ctx.stroke();
      ctx.restore();

      // tiny view label
      ctx.globalAlpha = alpha * 0.66;
      ctx.fillStyle = 'rgba(190, 204, 255, 0.9)';
      ctx.font = '500 9.5px "JetBrains Mono Variable", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cam.label, cx, cy + (narrow ? 25 : 32));
    });

    // latent embedding matrix on the right (wide screens only)
    if (!narrow) {
      const cols = 7;
      const rows = 9;
      const cellW = 10;
      const cellH = 9;
      const gap = 4;
      const gridW = cols * cellW + (cols - 1) * gap;
      const gridH = rows * cellH + (rows - 1) * gap;
      const gx = w * 0.855 - gridW / 2;
      const gy = h * 0.52 - gridH / 2;
      const rand = mulberry32(441);
      ctx.save();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const seed = rand();
          const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(time * 1.1 + seed * 12 + c * 0.7 + r * 0.35));
          ctx.globalAlpha = alpha * (0.08 + pulse * 0.33);
          ctx.fillStyle = '#b7c8ff';
          roundRect(ctx, gx + c * (cellW + gap), gy + r * (cellH + gap), cellW, cellH, 2.5);
          ctx.fill();
        }
      }
      ctx.restore();
      ctx.globalAlpha = alpha * 0.45;
      ctx.fillStyle = 'rgba(180, 196, 255, 0.8)';
      ctx.font = '500 8px "JetBrains Mono Variable", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('LATENT', gx + gridW / 2, gy + gridH + 18);
    }
    ctx.restore();
  }

  _drawBones(ctx, points, alpha, strokeStyle, lineWidth) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [a, b] of HAND_BONES) {
      ctx.beginPath();
      ctx.moveTo(points[a][0], points[a][1]);
      ctx.lineTo(points[b][0], points[b][1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawHandScene(ctx, { w, h, time, alpha, hand, handX, handY, handScale, narrow }) {
    ctx.save();

    // sweeping orbit marks around the signing hand
    ctx.save();
    ctx.translate(handX, handY);
    ctx.strokeStyle = 'rgba(147, 174, 255, 0.32)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 8]);
    ctx.lineDashOffset = -time * 10;
    ctx.beginPath();
    ctx.arc(0, 0, handScale * 1.03, -0.9 + Math.sin(time * 0.3) * 0.08, 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, handScale * 1.16, 2.2, 3.55);
    ctx.stroke();
    ctx.restore();

    // ghost hands trail the current gesture
    for (let g = 2; g >= 1; g--) {
      const ghost = handPointsAt(time - g * 0.28, handScale).map(([x, y]) => [handX + x, handY + y]);
      this._drawBones(
        ctx,
        ghost,
        alpha * (g === 2 ? 0.1 : 0.2),
        'rgba(147, 174, 255, 0.85)',
        1.1,
      );
    }
    this._drawBones(ctx, hand, alpha * 0.92, 'rgba(206, 218, 255, 0.9)', 1.7);

    // decoded sign tokens on the right
    const rows = narrow ? 2 : 3;
    const padX = narrow ? 14 : 22;
    const startX = w * (narrow ? 0.46 : 0.49);
    const maxW = w - startX - padX;
    const pillH = narrow ? 13 : 17;
    const rowGap = narrow ? 16 : 20;
    const blockH = rows * pillH + (rows - 1) * rowGap;
    const top = h * 0.52 - blockH / 2;
    const pillGap = narrow ? 5 : 8;
    const active = Math.floor(time * 1.6) % (rows * 3);

    // dotted connector from hand to tokens
    ctx.save();
    ctx.globalAlpha = alpha * 0.45;
    ctx.strokeStyle = 'rgba(147, 174, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    ctx.lineDashOffset = -time * 16;
    ctx.beginPath();
    const fromX = handX + handScale * 0.72;
    const fromY = handY + handScale * 0.12;
    ctx.moveTo(fromX, fromY);
    ctx.bezierCurveTo(
      fromX + (startX - fromX) * 0.45, fromY,
      startX - (startX - fromX) * 0.18, h * 0.52,
      startX - 10, h * 0.52,
    );
    ctx.stroke();
    ctx.restore();

    for (let r = 0; r < rows; r++) {
      const ratios = TOKEN_ROWS[r];
      const total = ratios.reduce((a, b) => a + b, 0);
      let x = startX;
      const avail = maxW - pillGap * (ratios.length - 1);
      ratios.forEach((ratio, c) => {
        const pw = (ratio / total) * avail;
        const y = top + r * (pillH + rowGap);
        const isActive = r * 3 + c === active;
        const shimmer = 0.5 + 0.5 * Math.sin(time * 2.1 - c * 0.9 + r);
        ctx.save();
        ctx.globalAlpha = alpha * (isActive ? 0.95 : 0.62);
        ctx.fillStyle = isActive
          ? `rgba(147, 174, 255, ${0.22 + shimmer * 0.16})`
          : 'rgba(147, 174, 255, 0.08)';
        roundRect(ctx, x, y, pw, pillH, pillH / 2);
        ctx.fill();
        ctx.strokeStyle = isActive
          ? 'rgba(190, 206, 255, 0.7)'
          : 'rgba(158, 180, 255, 0.34)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // inner token glyph bars
        const inset = pillH * 0.34;
        const barW = Math.max(2, (pw - inset * 2) * (0.35 + 0.25 * Math.sin(shimmer * 3 + c)));
        ctx.globalAlpha = alpha * (isActive ? 0.8 : 0.4);
        ctx.fillStyle = 'rgba(203, 215, 255, 0.9)';
        roundRect(ctx, x + inset, y + pillH / 2 - 1, barW, 2, 1);
        ctx.fill();
        ctx.restore();
        x += pw + pillGap;
      });
    }

    // tiny sign wave pulses near the wrist
    const pulseX = handX + handScale * 0.55;
    const pulseY = handY + handScale * 0.52;
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.65 + i / 3) % 1;
      ctx.save();
      ctx.globalAlpha = alpha * (1 - t) * 0.35;
      ctx.strokeStyle = 'rgba(147, 174, 255, 0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pulseX, pulseY, 4 + t * 18, -0.45, 0.45);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this._ro?.disconnect();
    this._io?.disconnect();
    document.removeEventListener('visibilitychange', this._onVisibility);
  }
}
