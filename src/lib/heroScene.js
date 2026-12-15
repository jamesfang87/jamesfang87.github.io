import { clamp, smoothstep, prefersReducedMotion } from './utils.js';
import { loadOmniClip, omniBaseUrl, SinglePersonScene } from './omniScene.js';
import { HERO_VARIANTS, HERO_LOOP, HERO_CLIP } from './omniConfigs.js';

/**
 * Opening hero: a real scanned room with one reconstructed person (Aria Stereo
 * capture), draggable to orbit. Scrolling shifts the view aside so the name and
 * "CS @ UT Austin" can slide in.
 */
export class HeroScene {
  constructor({ stage, canvas }) {
    this.stage = stage;
    this.canvas = canvas;
    this.reduced = prefersReducedMotion();
    this.wanted = false;
    this.active = false;
    this.ready = false;
    this.view = null;
    this.variant = 'fit';

    this._load();
  }

  async _load() {
    try {
      const base = omniBaseUrl();
      const meta = await fetch(`${base}meta.json`).then((r) => r.json());
      const clip = await loadOmniClip(base, HERO_CLIP, meta);
      this.view = new SinglePersonScene({
        canvas: this.canvas,
        clip,
        palette: 'blue',
        variants: HERO_VARIANTS,
        variant: this.variant,
        reduced: this.reduced,
        interactive: true,
        playing: !this.reduced,
        loopDuration: HERO_LOOP,
        initialProgress: 0,
        axes: true,
        dragTarget: this.stage,
      });
      this.ready = true;
      this.stage.classList.add('is-ready');
      if (this.active) this.view.start();
    } catch (error) {
      console.warn('Hero 4D scene could not start:', error);
      this.stage.classList.add('is-fallback');
    }
  }

  setWanted(active) {
    this.wanted = active;
    this.active = active;
    if (!this.view) return;
    if (active) this.view.start();
    else this.view.pause();
  }

  destroy() {
    this.view?.destroy();
  }
}
