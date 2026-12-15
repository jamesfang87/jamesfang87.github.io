import { clamp, prefersReducedMotion } from './utils.js';
import { loadOmniClip, omniBaseUrl, SinglePersonScene } from './omniScene.js';
import {
  RESEARCH_VARIANTS,
  RESEARCH_LOOP,
  RESEARCH_INITIAL_PROGRESS,
  RESEARCH_CLIP,
} from './omniConfigs.js';

/**
 * Research figure: one reconstructed person walking through a real scanned
 * office (Aria RGB capture). Interactive 4D: drag to orbit, play/pause, scrub.
 */
export class ResearchViewer {
  constructor({ root, reduced = prefersReducedMotion() }) {
    this.root = root;
    this.canvas = root.querySelector('[data-research-canvas]');
    this.playBtn = root.querySelector('[data-rv-play]');
    this.range = root.querySelector('[data-rv-range]');
    this.reduced = reduced;
    this.variant = window.matchMedia('(max-width: 760px)').matches ? 'mobile' : 'wide';
    this.started = false;
    this.ready = false;
    this.active = false;
    this.playing = !reduced;
    this.progress = RESEARCH_INITIAL_PROGRESS;
    this.scrubbing = false;
    this.scene = null;

    if (this.range) this.range.value = String(Math.round(this.progress * 1000));
    this._bindUI();
  }

  _bindUI() {
    this._mql = window.matchMedia('(max-width: 760px)');
    this._onMql = () => this.setVariant(this._mql.matches ? 'mobile' : 'wide');
    this._mql.addEventListener?.('change', this._onMql);

    this.playBtn?.addEventListener('click', () => {
      this.playing = !this.playing;
      this.scene?.setPlaying(this.playing);
      this._syncPlayUI();
    });

    if (this.range) {
      this.range.addEventListener('input', () => {
        this.progress = clamp(Number(this.range.value) / 1000, 0, 1);
        this.scene?.setProgress(this.progress);
      });
      const begin = () => {
        this.scrubbing = true;
        this.scene?.setScrubbing(true);
      };
      const end = () => {
        if (!this.scrubbing) return;
        this.scrubbing = false;
        this.scene?.setScrubbing(false);
      };
      this.range.addEventListener('pointerdown', begin);
      this.range.addEventListener('touchstart', begin, { passive: true });
      window.addEventListener('pointerup', end);
      window.addEventListener('touchend', end);
      window.addEventListener('pointercancel', end);
    }
  }

  _syncPlayUI() {
    if (!this.playBtn) return;
    this.playBtn.classList.toggle('is-playing', this.playing);
    this.playBtn.setAttribute('aria-pressed', String(this.playing));
    this.playBtn.setAttribute('aria-label', this.playing ? 'Pause motion' : 'Play motion');
  }

  async init() {
    if (this.started) return;
    this.started = true;
    try {
      const base = omniBaseUrl();
      const meta = await fetch(`${base}meta.json`).then((r) => r.json());
      const clip = await loadOmniClip(base, RESEARCH_CLIP, meta);
      this.scene = new SinglePersonScene({
        canvas: this.canvas,
        clip,
        palette: 'rose',
        variants: RESEARCH_VARIANTS,
        variant: this.variant,
        reduced: this.reduced,
        interactive: true,
        playing: this.playing,
        loopDuration: RESEARCH_LOOP,
        initialProgress: this.progress,
        axes: true,
        dragTarget: this.root,
        onProgress: (p) => {
          this.progress = p;
          if (!this.scrubbing && this.range) this.range.value = String(Math.round(p * 1000));
        },
      });
      this.ready = true;
      this.root.classList.add('is-ready');
      this._syncPlayUI();
      if (this.active) this.scene.start();
      else this.scene.pause();
    } catch (error) {
      console.warn('4D research viewer could not start:', error);
      this.root.classList.add('is-fallback');
    }
  }

  setVariant(variant) {
    if (this.variant === variant) return;
    this.variant = variant;
    this.scene?.setVariant(variant);
  }

  setActive(active) {
    this.active = active;
    if (!this.scene) return;
    if (active) this.scene.start();
    else this.scene.pause();
  }

  destroy() {
    this._mql?.removeEventListener?.('change', this._onMql);
    this.scene?.destroy();
  }
}
