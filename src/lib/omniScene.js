import * as THREE from 'three';
import { clamp, damp, smoothstep, prefersReducedMotion } from './utils.js';

/* ── Data loading ─────────────────────────────────────────────── */

async function gunzip(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return buffer;
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

async function fetchGz(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return gunzip(await res.arrayBuffer());
}

export function omniBaseUrl() {
  return new URL('./omni4d/', document.baseURI).href;
}

/**
 * Loads one capture: 100-frame delta-encoded SMPL motion and faces.
 */
export async function loadOmniClip(baseUrl, key, meta, options = {}) {
  const info = meta.clips[key];
  const [meshBuf, facesBuf] = await Promise.all([
    fetchGz(`${baseUrl}${key}_mesh.bin.gz`),
    fetch(`${baseUrl}${key}_faces.bin`).then((r) => r.arrayBuffer()),
  ]);
  const F = info.frames, V = info.verts;
  const raw = new Int16Array(meshBuf);
  const prev = new Int32Array(V * 3);
  const mesh = new Float32Array(F * V * 3);
  let floor = Infinity;
  for (let f = 0; f < F; f++) {
    const base = f * V * 3;
    for (let i = 0; i < V * 3; i++) {
      const v = prev[i] + raw[base + i];
      prev[i] = v;
      mesh[base + i] = v * 0.001;
      if (i % 3 === 1 && v * 0.001 < floor) floor = v * 0.001;
    }
  }
  // Put the lowest foot on y = 0 for the whole sequence (no per-frame sliding).
  for (let i = 1; i < mesh.length; i += 3) mesh[i] -= floor;

  // Foot centre per frame (for the contact shadow).
  const footX = new Float32Array(F), footZ = new Float32Array(F);
  for (let f = 0; f < F; f++) {
    const base = f * V * 3;
    let sx = 0, sz = 0, cnt = 0;
    for (let i = 0; i < V; i++) {
      if (mesh[base + i * 3 + 1] < 0.14) {
        sx += mesh[base + i * 3]; sz += mesh[base + i * 3 + 2]; cnt++;
      }
    }
    footX[f] = sx / Math.max(1, cnt); footZ[f] = sz / Math.max(1, cnt);
  }

  // Optional placement: move a motion sequence into another position.
  const pl = options.placement;
  if (pl) {
    const scale = pl.scale ?? 1;
    const rot = pl.rot ?? 0;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const ax = footX[0], az = footZ[0];
    for (let f = 0; f < F; f++) {
      const base = f * V * 3;
      for (let i = 0; i < V; i++) {
        const x = mesh[base + i * 3], z = mesh[base + i * 3 + 2];
        const dx = x - ax, dz = z - az;
        mesh[base + i * 3] = scale * (cr * dx - sr * dz) + pl.x;
        mesh[base + i * 3 + 2] = scale * (sr * dx + cr * dz) + pl.z;
      }
      const fdx = footX[f] - ax, fdz = footZ[f] - az;
      footX[f] = scale * (cr * fdx - sr * fdz) + pl.x;
      footZ[f] = scale * (sr * fdx + cr * fdz) + pl.z;
    }
  }

  // Landmarks for the forehead capture camera
  const camPos = new Float32Array(F * 3);
  const camYaw = new Float32Array(F);
  for (let f = 0; f < F; f++) {
    const base = f * V * 3;
    const nx = mesh[base + info.nose * 3], ny = mesh[base + info.nose * 3 + 1], nz = mesh[base + info.nose * 3 + 2];
    const lx = mesh[base + info.ear_l * 3], lz = mesh[base + info.ear_l * 3 + 2];
    const rx = mesh[base + info.ear_r * 3], rz = mesh[base + info.ear_r * 3 + 2];
    let dx = nx - (lx + rx) * 0.5, dz = nz - (lz + rz) * 0.5;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    camPos[f * 3] = nx + dx * 0.025;
    camPos[f * 3 + 1] = ny + 0.11;
    camPos[f * 3 + 2] = nz + dz * 0.025;
    camYaw[f] = Math.atan2(dx, dz);
  }

  return {
    mesh, worldFrames: mesh, frames: F, verts: V,
    faces: new Uint16Array(facesBuf),
    camPos, camYaw, footX, footZ,
    nose: info.nose, ear_l: info.ear_l, ear_r: info.ear_r,
  };
}

const PALETTES = {
  blue: { top: 0x9eb2f3, emissive: 0x1b2750 },
  rose: { top: 0xe9adc0, emissive: 0x381a28 },
};

/**
 * A single reconstructed person moving through space.
 * Used both for the opening hero scene and the research viewer.
 */
export class SinglePersonScene {
  constructor({
    canvas,
    clip,
    palette = 'blue',
    variants,
    variant,
    reduced = prefersReducedMotion(),
    interactive = true,
    playing = true,
    loopDuration = 12,
    initialProgress = 0,
    axes = true,
    onProgress = null,
    dragTarget = null,
    loopReverse = false,
  }) {
    this.canvas = canvas;
    this.clip = clip;
    this.variants = variants;
    this.variant = variant;
    this.reduced = reduced;
    this.interactive = interactive;
    this.playing = playing && !reduced;
    this.loopDuration = loopDuration;
    this.progress = initialProgress;
    this.loopReverse = loopReverse;
    this.onProgress = onProgress;
    this.dragTarget = dragTarget || canvas;
    this.active = false;
    this.raf = 0;
    this.time = 0;
    this.lastTick = 0;
    this.lastFrameKey = -1;
    this.scrubbing = false;
    this.yaw = 0; this.yawTarget = 0;
    this.pitch = 0; this.pitchTarget = 0;
    this.dragging = false;
    this.shift = new THREE.Vector2(0, 0);
    this.shiftTarget = new THREE.Vector2(0, 0);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(this.dpr);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.05, 90);

    this._buildLights();
    this._buildPerson(palette, axes);
    if (interactive) this._bindOrbit();
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(this.canvas.parentElement || this.canvas);

    this.setVariant(variant, true);
    this.resize();
    this._updatePerson(true);
    this._render();
  }

  _buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xe4ebff, 0x232538, 1.45));
    const key = new THREE.DirectionalLight(0xfff5ea, 2.45);
    key.position.set(3.5, 6.5, 6);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x95a8ff, 1.9);
    rim.position.set(-5.5, 4.2, -3.5);
    this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffbe9a, 0.9);
    fill.position.set(6, 1.2, 4);
    this.scene.add(fill);
  }

  _buildPerson(palette, axes) {
    const clip = this.clip;
    const pal = PALETTES[palette] || PALETTES.blue;
    this.matBody = new THREE.MeshStandardMaterial({
      color: pal.top, roughness: 0.58, metalness: 0.02,
      emissive: pal.emissive, emissiveIntensity: 0.22,
    });
    this.gearMat = new THREE.MeshStandardMaterial({ color: 0x2b3044, roughness: 0.45, metalness: 0.35 });
    this.tallyMat = new THREE.MeshBasicMaterial({ color: 0xff8a66 });

    this.geo = new THREE.BufferGeometry();
    this.posArr = new Float32Array(clip.verts * 3);
    this.attr = new THREE.BufferAttribute(this.posArr, 3);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.attr);
    this.geo.setIndex(new THREE.BufferAttribute(clip.faces, 1));
    this.geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(this.geo, this.matBody);
    this.mesh.frustumCulled = false;
    this.person = new THREE.Group();
    this.person.add(this.mesh);

    // forehead camera
    this.gizmo = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.055, 0.05), this.gearMat);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.022, 16), this.gearMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0.018, -0.002, 0.033);
    const tally = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), this.tallyMat);
    tally.position.set(-0.03, 0.016, 0.028);
    this.gizmo.add(body, lens, tally);
    if (axes) {
      const size = 0.24;
      const ag = new THREE.BufferGeometry();
      ag.setAttribute('position', new THREE.Float32BufferAttribute([
        0, 0, 0, size, 0, 0, 0, 0, 0, 0, size, 0, 0, 0, 0, 0, 0, size,
      ], 3));
      ag.setAttribute('color', new THREE.Float32BufferAttribute([
        1.0, 0.42, 0.42, 1.0, 0.42, 0.42,
        0.48, 0.86, 0.58, 0.48, 0.86, 0.58,
        0.42, 0.62, 1.0, 0.42, 0.62, 1.0,
      ], 3));
      const axesLines = new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false }));
      axesLines.position.set(0, 0.085, 0);
      axesLines.renderOrder = 5;
      this.gizmo.add(axesLines);
    }
    this.person.add(this.gizmo);

    // soft contact shadow
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,0.52)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.05),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.004;
    this.person.add(this.shadow);

    this.scene.add(this.person);
  }

  _bindOrbit() {
    const c = this.canvas;
    let id = null, lx = 0, ly = 0;
    c.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      id = ev.pointerId; lx = ev.clientX; ly = ev.clientY;
      this.dragging = true;
      this.dragTarget?.classList.add('is-dragging');
      c.setPointerCapture?.(ev.pointerId);
    });
    c.addEventListener('pointermove', (ev) => {
      if (!this.dragging || ev.pointerId !== id) return;
      const dx = ev.clientX - lx, dy = ev.clientY - ly;
      lx = ev.clientX; ly = ev.clientY;
      this.yawTarget -= dx * 0.0042;
      this.pitchTarget = clamp(this.pitchTarget + dy * 0.0026, -3.4, 3.4);
    });
    const end = (ev) => {
      if (!this.dragging) return;
      this.dragging = false;
      id = null;
      this.dragTarget?.classList.remove('is-dragging');
      if (ev?.pointerId != null) c.releasePointerCapture?.(ev.pointerId);
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('lostpointercapture', end);
  }

  setVariant(name, initial = false) {
    if (!this.variants[name]) return;
    this.variant = name;
    if (!initial) {
      this.resize();
      this._render();
    }
  }

  _fitCamera(fit, aspect) {
    const t = smoothstep(0.55, 1.12, aspect);
    const cx = fit.centerNarrow[0] + (fit.centerWide[0] - fit.centerNarrow[0]) * t;
    const cy = fit.centerNarrow[1] + (fit.centerWide[1] - fit.centerNarrow[1]) * t;
    const cz = fit.centerNarrow[2] + (fit.centerWide[2] - fit.centerNarrow[2]) * t;
    const halfW = Math.min(fit.halfW, fit.narrowMinW + fit.narrowGain * aspect);
    const halfH = Math.max(fit.halfH, halfW / aspect);
    const d = halfH / Math.tan((fit.fov * Math.PI) / 360);
    const ce = Math.cos(fit.el), se = Math.sin(fit.el);
    return {
      pos: [cx + d * ce * Math.sin(fit.az), cy + d * se, cz + d * ce * Math.cos(fit.az)],
      look: [cx, cy, cz],
      fov: fit.fov,
    };
  }

  resize() {
    const host = this.canvas.parentElement || this.canvas;
    const rect = host.getBoundingClientRect();
    const w = Math.round(rect.width), h = Math.round(rect.height);
    if (w < 2 || h < 2) return;
    this.w = w; this.h = h;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    const camCfg = this.variants[this.variant].camera;
    const aspect = w / h;
    this._effectiveCam = camCfg.fit ? this._fitCamera(camCfg.fit, aspect) : camCfg;
    this.camera.aspect = aspect;
    this.camera.fov = this._effectiveCam.fov;
    this.camera.updateProjectionMatrix();
    if (!this.active) this._render();
  }

  /* progress 0..1 → interpolated pose */
  _updatePerson(force = false) {
    const clip = this.clip;
    const p = clamp(this.progress, 0, 1);
    const ff = p * (clip.frames - 1);
    const key = Math.round(ff * 100);
    if (!force && key === this.lastFrameKey) return;
    this.lastFrameKey = key;
    const f0 = Math.floor(ff), f1 = Math.min(f0 + 1, clip.frames - 1), a = ff - f0;
    const V = clip.verts, data = clip.worldFrames, b0 = f0 * V * 3, b1 = f1 * V * 3;
    const pos = this.posArr;
    const ia = 1 - a;
    for (let i = 0; i < V * 3; i++) pos[i] = data[b0 + i] * ia + data[b1 + i] * a;
    this.attr.needsUpdate = true;
    this.geo.computeVertexNormals();

    // forehead camera follows the interpolated landmarks
    const cp = clip.camPos;
    this.gizmo.position.set(
      cp[f0 * 3] * ia + cp[f1 * 3] * a,
      cp[f0 * 3 + 1] * ia + cp[f1 * 3 + 1] * a,
      cp[f0 * 3 + 2] * ia + cp[f1 * 3 + 2] * a,
    );
    const y0 = clip.camYaw[f0], y1 = clip.camYaw[f1];
    this.gizmo.rotation.y = Math.atan2(Math.sin(y0) * ia + Math.sin(y1) * a, Math.cos(y0) * ia + Math.cos(y1) * a);

    // soft contact shadow follows the interpolated foot centre
    const fx = clip.footX[f0] * ia + clip.footX[f1] * a;
    const fz = clip.footZ[f0] * ia + clip.footZ[f1] * a;
    this.shadow.position.set(fx, 0.004, fz);
  }

  setProgress(p) {
    this.progress = clamp(p, 0, 1);
    this._updatePerson(true);
    this._render();
  }

  setPlaying(playing) { this.playing = playing; }
  setScrubbing(v) { this.scrubbing = v; }
  setViewShift(x, y, immediate = false) {
    this.shiftTarget.set(x, y);
    if (immediate) this.shift.copy(this.shiftTarget);
  }
  setOrbit(yaw, pitch, immediate = false) {
    this.yawTarget = yaw; this.pitchTarget = pitch;
    if (immediate) { this.yaw = yaw; this.pitch = pitch; }
  }

  _render() {
    const cam = this._effectiveCam || this.variants[this.variant].camera;
    const [lx, ly, lz] = cam.look;
    const tx = lx + this.shift.x, ty = ly + this.shift.y, tz = lz;
    const ox = cam.pos[0] - lx, oy = cam.pos[1] - ly, oz = cam.pos[2] - lz;
    const r = Math.hypot(ox, oy, oz);
    const az0 = Math.atan2(ox, oz);
    const el0 = Math.asin(oy / r);
    const sway = this.reduced ? 0 : Math.sin(this.time * 0.2) * 0.018;
    const az = az0 + this.yaw + sway;
    const el = clamp(el0 + this.pitch, -1.5, 1.5);
    this.camera.position.set(
      tx + r * Math.cos(el) * Math.sin(az),
      ty + r * Math.sin(el),
      tz + r * Math.cos(el) * Math.cos(az),
    );
    this.camera.lookAt(tx, ty, tz);
    this.renderer.render(this.scene, this.camera);
  }

  _tick(now) {
    if (!this.active) return;
    this.raf = requestAnimationFrame((t) => this._tick(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTick) / 1000));
    this.lastTick = now;
    this.time += dt;
    if (this.playing && !this.scrubbing) {
      this.progress += dt / this.loopDuration;
      if (this.progress >= 1) this.progress -= Math.floor(this.progress);
      this.onProgress?.(this.progress);
    }
    this._updatePerson();
    this.yaw = damp(this.yaw, this.yawTarget, 8, dt);
    this.pitch = damp(this.pitch, this.pitchTarget, 8, dt);
    this.shift.x = damp(this.shift.x, this.shiftTarget.x, 9, dt);
    this.shift.y = damp(this.shift.y, this.shiftTarget.y, 9, dt);
    this._render();
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.lastTick = performance.now();
    this.raf = requestAnimationFrame((t) => this._tick(t));
  }

  pause() {
    this.active = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.pause();
    this._ro?.disconnect();
    this.renderer.dispose();
  }
}
