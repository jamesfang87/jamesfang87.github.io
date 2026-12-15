// Camera, room-scan styling and layout configurations for the two real 4D scenes.

export const HERO_CLIP = 'ariaStereo'; // Aria Stereo robot-home capture — opening slide
export const RESEARCH_CLIP = 'ariaRgb'; // Aria RGB office capture — research walker

const BASE_POINT_SHADER = {
  low: '#586386',
  mid: '#9caacb',
  high: '#dde4f6',
  floor: '#3a4360',
  twinkle: 0.05,
  uSize: 0.019,
  uMax: 2.6,
  dustSize: 0.016,
  dustMax: 3.2,
  minAlpha: 0.34,
};

// ── Opening hero: Aria Stereo capture (S02_robothome_2) ─────────
const HERO_ROOM = {
  stage: { x0: -1.6, x1: 1.4, z0: -1.4, z1: 2.05, yMin: 0.075 },
  xMin: -1.56,
  foregroundXMin: -1.35,
  dustYMax: 1.84,
  zMax: 4.3,
  yMin: -0.08,
  dustFrac: 0.02,
  foregroundZ: 1.9,
  foregroundKeep: 0,
  thinZ: 0.9,
  thinY: 0.075,
  thinFrac: 0.35,
  shader: {
    ...BASE_POINT_SHADER,
    focus: [0.1, 0, 0.1],
    focusStart: 1.0,
    focusEnd: 6.2,
    fogStart: 15,
    fogRange: 6,
    nearStart: 1.3,
    nearEnd: 3.2,
  },
};

export const HERO_VARIANTS = {
  fit: {
    camera: {
      fit: {
        centerNarrow: [0.82, 1.0, -0.1],
        centerWide: [2.02, 1.0, -0.15],
        az: 0.126,
        el: 0.41,
        fov: 38,
        halfW: 4.0,
        halfH: 1.45,
        narrowMinW: 1.35,
        narrowGain: 1.45,
      },
    },
    orbit: { yaw: 0.8, pitchMin: -0.18, pitchMax: 0.34 },
    room: HERO_ROOM,
  },
};

export const HERO_LOOP = 14;

// ── Research viewer: Aria RGB office capture (S02_office_1) ─────
// One person: studies something, then walks across the room.
const RESEARCH_ROOM = {
  stage: { x0: -2.15, x1: 3.95, z0: -1.85, z1: 1.5, yMin: 0.075 },
  foregroundXMin: -1.7,
  zMax: 3.6,
  yMin: -0.08,
  dustFrac: 0.03,
  foregroundZ: 1.9,
  foregroundKeep: 0.045,
  thinZ: 1.0,
  thinY: 0.075,
  thinFrac: 0.3,
  shader: {
    ...BASE_POINT_SHADER,
    focus: [0.85, 0, -0.2],
    focusStart: 1.8,
    focusEnd: 7.5,
    fogStart: 15,
    fogRange: 7,
    nearStart: 1.3,
    nearEnd: 3.4,
  },
};

export const RESEARCH_VARIANTS = {
  wide: {
    camera: { pos: [0.45, 2.9, 6.65], look: [0.45, 0.9, -0.25], fov: 34 },
    orbit: { yaw: 0.46, pitchMin: -0.1, pitchMax: 0.26 },
    room: RESEARCH_ROOM,
  },
  mobile: {
    camera: { pos: [0.65, 3.07, 7.74], look: [0.65, 0.9, -0.2], fov: 36 },
    orbit: { yaw: 0.4, pitchMin: -0.1, pitchMax: 0.24 },
    room: RESEARCH_ROOM,
  },
};

export const RESEARCH_LOOP = 11;
export const RESEARCH_INITIAL_PROGRESS = 0.52;
