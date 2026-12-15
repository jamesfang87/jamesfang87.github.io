import {
  TAU,
  clamp,
  damp,
  easeInOutCubic,
  mulberry32,
  prefersReducedMotion,
  smoothstep,
} from './utils.js';
import { PHI_POINTS } from './phiPoints.js';
import { DDX_POINTS } from './ddxPoints.js';

// Uniform scan-blue dots, matching the OmniEgoCap-style point clouds.
const POINT_COLOR = 'rgba(186, 200, 243, 0.94)';
const COUNT = Math.min(PHI_POINTS.length, DDX_POINTS.length);
const ASSEMBLE_DURATION = 2.9;

function sortByAngle(points) {
  return points
    .map((p) => ({ p, a: Math.atan2(p[1], p[0]) }))
    .sort((x, y) => x.a - y.a)
    .map((x) => x.p);
}

function createParticles() {
  const rnd = mulberry32(20261230);
  const noisy = ([x, y]) => {
    const smudge = () => (rnd() < 0.08 ? (rnd() - 0.5) * 0.07 : 0);
    return [
      x + (rnd() - 0.5) * 0.05 + smudge(),
      y + (rnd() - 0.5) * 0.05 + smudge(),
    ];
  };
  const src = sortByAngle(PHI_POINTS.slice(0, COUNT).map(noisy));
  const dst = sortByAngle(DDX_POINTS.slice(0, COUNT).map(noisy));
  const particles = [];
  for (let i = 0; i < COUNT; i++) {
    const a = rnd() * TAU;
    const r = Math.cbrt(rnd());
    particles.push({
      src: src[i],
      dst: dst[i],
      delay: rnd(),
      swirl: (rnd() < 0.5 ? -1 : 1) * (0.3 + rnd() * 0.55),
      bulge: 0.05 + rnd() * 0.2,
      ox: (rnd() - 0.5) * 0.22,
      oy: (rnd() - 0.5) * 0.22,
      wob: rnd() * TAU,
      jitter: i % 3 === 0 ? 1 : 0.55,
      // scatter used for the initial assemble-in
      sa: a,
      sr: r,
      sz: (rnd() - 0.5) * 0.9,
      curl: (rnd() < 0.5 ? -1 : 1) * (0.07 + rnd() * 0.24),
      scramble: (rnd() - 0.5) * 0.35,
    });
  }
  return particles;
}

/**
 * A single point cloud that sits in the projects stage and morphs between
 * the Phi glyph (left slot) and the stacked d/dx glyph (right slot),
 * with a manim-like swirling vortex between shapes.
 */
export function initProjectsGlyph(stage) {
  const canvas = stage.querySelector('[data-projects-canvas]');
  const slot = stage.querySelector('[data-projects-slot]');
  if (!canvas || !slot) return null;
  const ctx = canvas.getContext('2d');
  const reduced = prefersReducedMotion();
  const particles = createParticles();

  let w = 0, h = 0, dpr = 1;
  let c0x = 0, c0y = 0, c1x = 0, c1y = 0;
  let S0 = 1, S1 = 1, sizeK0 = 1, sizeK1 = 1;
  let visible = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  let p = 0;
  let assembling = false;
  let assembleElapsed = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function measure() {
    const stageRect = stage.getBoundingClientRect();
    const slotRect = slot.getBoundingClientRect();
    w = Math.max(2, Math.round(stageRect.width));
    h = Math.max(2, Math.round(stageRect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sw = slotRect.width, sh = slotRect.height;
    c0x = slotRect.left - stageRect.left + sw / 2;
    c0y = slotRect.top - stageRect.top + sh / 2;
    const isWide = window.matchMedia('(min-width: 961px)').matches;
    c1x = isWide ? w - c0x : c0x;
    c1y = c0y;
    S0 = Math.min(sh * 0.39, sw * 0.42);
    S1 = Math.min(sh * 0.38, sw * 0.24);
    sizeK0 = clamp(S0 / 218, 0.8, 1.06);
    sizeK1 = clamp(S1 / 130, 0.9, 1.06);
    if (reduced) draw();
  }

  function draw() {
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);

    const m = smoothstep(0.16, 0.8, p);
    const settle = smoothstep(0.44, 0.94, p);
    const S = S0 + (S1 - S0) * settle;
    const cx = c0x + (c1x - c0x) * settle;
    const cy = c0y + (c1y - c0y) * settle;
    const sizeK = sizeK0 + (sizeK1 - sizeK0) * settle;
    const radius = 1.02 * sizeK;

    const yaw = (reduced ? 0 : Math.sin(time * 0.31) * 0.045) + pointer.x * 0.17;
    const pitch = -pointer.y * 0.08 + (reduced ? 0 : Math.sin(time * 0.25 + 0.6) * 0.014);
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosX = Math.cos(pitch), sinX = Math.sin(pitch);
    const perspPx = 3.4 * S;

    const asm = assembling
      ? easeInOutCubic(clamp(assembleElapsed / ASSEMBLE_DURATION, 0, 1))
      : 1;
    const q = 1 - asm;
    const ampX = Math.min(w * 0.32, S * 1.9);
    const ampY = Math.min(h * 0.34, S * 1.35);
    ctx.fillStyle = POINT_COLOR;

    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const stagger = pt.delay * 0.16;
      const te = easeInOutCubic(clamp((m - stagger) / (1 - stagger), 0, 1));
      const arc = Math.sin(Math.PI * te);

      // morph between normalized glyph shapes with a manim-style swirl
      let nx = pt.src[0] + (pt.dst[0] - pt.src[0]) * te;
      let ny = pt.src[1] + (pt.dst[1] - pt.src[1]) * te;
      if (arc > 0.0001) {
        const ang = pt.swirl * arc;
        const c = Math.cos(ang), s = Math.sin(ang);
        const rx = nx * c - ny * s;
        const ry = nx * s + ny * c;
        const bulge = 1 + pt.bulge * arc;
        nx = rx * bulge + pt.ox * arc;
        ny = ry * bulge + pt.oy * arc;
      }
      let x = nx * S;
      let y = ny * S;

      // subtle settled life
      if (arc < 0.02) {
        x += Math.sin(time * 0.9 + pt.wob) * 0.65 * sizeK * pt.jitter;
        y += Math.cos(time * 0.75 + pt.wob * 1.3) * 0.6 * sizeK * pt.jitter;
      }

      // slight 3D tilt
      const x1 = x * cosY;
      const z1 = -x * sinY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const f = perspPx / (perspPx - z2);
      let px = cx + x1 * f;
      let py = cy + y2 * f;

      // initial scatter → glyph assembly
      if (asm < 1) {
        const sx = cx + Math.cos(pt.sa) * pt.sr * ampX;
        const sy = cy + Math.sin(pt.sa) * pt.sr * ampY;
        const mx = (sx + px) * 0.5 - (py - sy) * pt.curl;
        const my = (sy + py) * 0.5 + (px - sx) * pt.curl;
        px = q * q * sx + 2 * q * asm * mx + asm * asm * px;
        py = q * q * sy + 2 * q * asm * my + asm * asm * py;
      }

      ctx.beginPath();
      ctx.arc(px, py, radius, 0, TAU);
      ctx.fill();
    }
  }

  function frame(now) {
    if (!visible) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (!reduced) time += dt;
    if (assembling) {
      assembleElapsed += dt;
      if (assembleElapsed >= ASSEMBLE_DURATION) {
        assembleElapsed = ASSEMBLE_DURATION;
        assembling = false;
      }
    }
    pointer.x = damp(pointer.x, pointer.tx, 4, dt);
    pointer.y = damp(pointer.y, pointer.ty, 4, dt);
    draw();
  }

  function ensureLoop() {
    if (raf || !visible || reduced) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function setProgress(value) {
    p = clamp(value, 0, 1);
    if (reduced || !visible) draw();
  }

  function assemble() {
    if (reduced) {
      assembling = false;
      assembleElapsed = ASSEMBLE_DURATION;
      draw();
      return;
    }
    assembling = true;
    assembleElapsed = 0;
    if (visible) ensureLoop();
    else draw();
  }

  const onMove = (ev) => {
    if (ev.pointerType === 'touch') return;
    const r = stage.getBoundingClientRect();
    pointer.tx = clamp(((ev.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    pointer.ty = clamp(((ev.clientY - r.top) / r.height) * 2 - 1, -1, 1);
  };
  const onLeave = () => { pointer.tx = 0; pointer.ty = 0; };
  stage.addEventListener('pointermove', onMove, { passive: true });
  stage.addEventListener('pointerleave', onLeave);

  const ro = new ResizeObserver(() => { measure(); draw(); });
  ro.observe(stage);
  ro.observe(slot);
  measure();

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (!visible) { cancelAnimationFrame(raf); raf = 0; return; }
      if (reduced) { draw(); return; }
      ensureLoop();
    }, { threshold: 0.08 });
    io.observe(stage);
  } else {
    visible = true;
    ensureLoop();
  }

  return {
    setProgress,
    assemble,
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io?.disconnect();
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
    },
  };
}
