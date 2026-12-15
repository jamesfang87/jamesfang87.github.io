import {
  TAU,
  clamp,
  easeInOutCubic,
  damp,
  mulberry32,
  prefersReducedMotion,
} from './utils.js';
import { PHI_POINTS } from './phiPoints.js';

// Uniform, scan-like dots — one color for the whole glyph.
const POINT_COLOR = 'rgba(186, 200, 243, 0.94)';

/**
 * A sparse point cloud that swirls into a 3D extruded cursive φ.
 * Each glyph sample is duplicated onto front and back layers; the slab is
 * rotated in perspective, with pointer parallax and a gentle idle sway.
 */
export function initPhiMorph(canvas) {
  const ctx = canvas.getContext('2d');
  const reduced = prefersReducedMotion();
  const raw = createRawPoints();
  const morphDuration = 3.1;

  let w = 0, h = 0, dpr = 1, S = 1, cx = 0, cy = 0, sizeK = 1;
  let visible = false;
  let started = false;
  let raf = 0;
  let last = 0;
  let elapsed = 0;
  let time = 0;
  let progress = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function createRawPoints() {
    const rnd = mulberry32(20261218);
    const pts = [];

    const scatter = () => {
      const a = rnd() * TAU;
      const rr = Math.cbrt(rnd());
      return {
        sx: Math.cos(a) * rr * 1.15,
        sy: Math.sin(a) * rr * 0.92,
        sz: (rnd() - 0.5) * 0.9,
      };
    };

    PHI_POINTS.forEach(([tx, ty], i) => {
      // a smudge of noise
      const nx = tx + (rnd() - 0.5) * 0.05 + (rnd() < 0.08 ? (rnd() - 0.5) * 0.07 : 0);
      const ny = ty + (rnd() - 0.5) * 0.05 + (rnd() < 0.08 ? (rnd() - 0.5) * 0.07 : 0);
      const base = scatter();
      pts.push({
        ...base,
        tx: nx, ty: ny, tz: 0,
        delay: rnd() * 0.42,
        curl: (rnd() < 0.5 ? -1 : 1) * (0.07 + rnd() * 0.24),
        color: POINT_COLOR,
        wob: rnd() * TAU,
        jitter: (i % 3 === 0) ? 1 : 0.55,
      });
    });
    return pts;
  }

  function running() { return raf !== 0; }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    w = Math.max(2, Math.round(rect.width));
    h = Math.max(2, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = w * 0.5;
    cy = h * 0.5;
    S = Math.min(h * 0.39, w * 0.42);
    sizeK = clamp(S / 218, 0.8, 1.06);
    if (reduced) {
      progress = 1;
      draw(0);
    } else if (!running()) {
      draw(0);
    }
  }

  function draw(timeNow) {
    ctx.clearRect(0, 0, w, h);
    const ampX = Math.min(S * 1.45, w * 0.44);
    const ampY = Math.min(S * 1.1, h * 0.43);

    // 3D pose: base three-quarter yaw, pointer parallax, gentle idle sway
    const yaw = 0.36
      + (reduced ? 0 : Math.sin(timeNow * 0.33) * 0.085)
      + pointer.x * 0.26;
    const pitch = 0.085
      - pointer.y * 0.11
      + (reduced ? 0 : Math.sin(timeNow * 0.27 + 0.8) * 0.022);
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosX = Math.cos(pitch), sinX = Math.sin(pitch);
    const perspPx = 3.3 * S;
    const radius = 1.02 * sizeK;

    for (let i = 0; i < raw.length; i++) {
      const p = raw[i];
      // start scatter in 3D (pixel units)
      const startX = p.sx * ampX;
      const startY = p.sy * ampY;
      const startZ = p.sz * S * 0.7;

      // curved 2D flight, linear depth travel
      const lp = clamp((progress - p.delay * 0.55) / 0.5, 0, 1);
      const l = easeInOutCubic(lp);
      const q = 1 - l;
      const tx = p.tx * S, ty = p.ty * S, tz = p.tz * S;
      const dx = tx - startX, dy = ty - startY;
      const mx = (startX + tx) * 0.5 - dy * p.curl;
      const my = (startY + ty) * 0.5 + dx * p.curl;
      let x = q * q * startX + 2 * q * l * mx + l * l * tx;
      let y = q * q * startY + 2 * q * l * my + l * l * ty;
      const z = startZ + (tz - startZ) * l;

      // settled noise: tiny twitch of some points
      const settled = clamp((l - 0.9) * 10, 0, 1);
      if (settled > 0 && p.jitter) {
        x += Math.sin(timeNow * 0.9 + p.wob) * 0.7 * sizeK * p.jitter * settled;
        y += Math.cos(timeNow * 0.75 + p.wob * 1.3) * 0.65 * sizeK * p.jitter * settled;
      }

      // rotate around Y, then X, then perspective project
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;
      const f = perspPx / (perspPx - z2);
      const px = cx + x1 * f;
      const py = cy + y2 * f;

      ctx.fillStyle = p.color;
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
    time += dt;
    if (started && progress < 1) {
      elapsed += dt;
      progress = clamp(elapsed / morphDuration, 0, 1);
      if (progress >= 1) started = false;
    }
    pointer.x = damp(pointer.x, pointer.tx, 4, dt);
    pointer.y = damp(pointer.y, pointer.ty, 4, dt);
    draw(time);
  }

  function ensureLoop() {
    if (raf || reduced || !visible) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function startMorph() {
    if (started) return;
    started = true;
    elapsed = 0;
    progress = 0;
  }

  const onMove = (ev) => {
    if (ev.pointerType === 'touch') return;
    const r = canvas.getBoundingClientRect();
    pointer.tx = clamp(((ev.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    pointer.ty = clamp(((ev.clientY - r.top) / r.height) * 2 - 1, -1, 1);
  };
  const onLeave = () => { pointer.tx = 0; pointer.ty = 0; };
  const host = canvas.parentElement;
  host.addEventListener('pointermove', onMove, { passive: true });
  host.addEventListener('pointerleave', onLeave);

  const ro = new ResizeObserver(() => resize());
  ro.observe(host);
  resize();

  let io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (!visible) { cancelAnimationFrame(raf); raf = 0; return; }
      if (reduced) { progress = 1; draw(0); return; }
      if (!started && progress === 0) startMorph();
      ensureLoop();
    }, { threshold: 0.18 });
    io.observe(canvas);
  } else {
    visible = true;
    if (reduced) { progress = 1; draw(0); }
    else { startMorph(); ensureLoop(); }
  }

  function replay() {
    if (reduced) { progress = 1; draw(0); return; }
    started = true;
    elapsed = 0;
    progress = 0;
    if (visible) ensureLoop();
    else draw(time);
  }

  return {
    replay,
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io?.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    },
  };
}
