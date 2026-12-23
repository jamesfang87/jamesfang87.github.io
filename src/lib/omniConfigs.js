// Camera and layout configurations for the two real 4D scenes.

export const HERO_CLIP = 'ariaStereo'; // Aria Stereo robot-home capture — opening slide
export const RESEARCH_CLIP = 'ariaRgb'; // Aria RGB office capture — research walker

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
  },
};

export const HERO_LOOP = 14;

// ── Research viewer: Aria RGB office capture (S02_office_1) ─────
export const RESEARCH_VARIANTS = {
  wide: {
    camera: { pos: [0.45, 2.9, 6.65], look: [0.45, 0.9, -0.25], fov: 34 },
    orbit: { yaw: 0.46, pitchMin: -0.1, pitchMax: 0.26 },
  },
  mobile: {
    camera: { pos: [0.65, 3.07, 7.74], look: [0.65, 0.9, -0.2], fov: 36 },
    orbit: { yaw: 0.4, pitchMin: -0.1, pitchMax: 0.24 },
  },
};

export const RESEARCH_LOOP = 11;
export const RESEARCH_INITIAL_PROGRESS = 0.52;
