import '@fontsource-variable/space-grotesk';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/sacramento';
import './styles.css';

import { site } from './data/site.js';
import { renderHeader, renderConnect, icons } from './shared.js';
import { HeroScene } from './lib/heroScene.js';
import { ResearchViewer } from './lib/researchViewer.js';
import { initPhiMorph } from './lib/phiMorph.js';
import { initDdxMorph } from './lib/ddxMorph.js';
import {
  escapeHtml as esc,
  prefersReducedMotion,
  clamp,
  smoothstep,
} from './lib/utils.js';

function renderHero() {
  return `
    <section class="hero" id="top" data-hero aria-label="Interactive 3D scan of a room with a reconstructed person">
      <div class="hero-stage" data-hero-stage>
        <canvas class="hero-canvas" data-hero-canvas aria-hidden="true"></canvas>
        <a class="hero-credit" href="#reference" aria-label="Visualization from OmniEgoCap; see reference 1">Visualization from <span class="cite-mark">[1]</span></a>
      </div>
    </section>
  `;
}

function renderAbout() {
  const { about, hero } = site;
  const statement = esc(about.statement)
    .replace('UT Austin', '<em>UT Austin</em>')
    .replace('embodied AI', '<em>embodied AI</em>')
    .replace('physical world.', '<em>physical world.</em>');
  return `
    <section class="section about" id="about" aria-labelledby="about-name">
      <div class="container">
        <p class="section-kicker about-kicker reveal"><span class="index">(01)</span><span class="kicker-label">${esc(about.eyebrow)}</span><span class="rule"></span></p>
        <h1 class="about-name reveal" id="about-name" style="--reveal-delay:40ms">
          <span class="line"><span style="--i:0">${esc(hero.firstName)}</span></span>
          <span class="line"><span style="--i:1"><em>${esc(hero.lastName)}</em></span></span>
        </h1>
        <p class="about-statement reveal" style="--reveal-delay:120ms">${statement}</p>
      </div>
    </section>
  `;
}

function renderResearch() {
  const { research } = site;
  return `
    <section class="research-hero research-hero--inline" id="research" aria-labelledby="research-title">
      <div class="container">
        <div class="research-head">
          <div class="research-copy">
            <p class="section-kicker research-kicker reveal"><span class="index">(02)</span><span class="kicker-label">${esc(research.kicker)}</span><span class="rule"></span></p>
            <h2 class="research-title reveal" id="research-title" style="--reveal-delay:60ms">${esc(research.title)} <em>${esc(research.titleItalic)}</em></h2>
          </div>
          <p class="research-lead reveal" style="--reveal-delay:120ms">${esc(research.lead)}</p>
        </div>
        <!-- 4D scene data from the public OmniEgoCap project page (Cho et al., NeurIPS 2026): https://github.com/KyungWonCho/OmniEgoCap -->
        <figure class="research-figure reveal" style="--reveal-delay:100ms" data-research-viewer>
          <div class="research-stage">
            <picture class="research-poster">
              <source media="(max-width: 760px)" srcset="./research-scene-mobile.webp" type="image/webp" />
              <img src="./research-scene-wide.webp" width="1781" height="854" alt="Real 3D body meshes, tinted rose and periwinkle, reconstructed in two groups inside a scanned point-cloud room. Each figure wears a small capture camera and several carry RGB coordinate axes." loading="lazy" decoding="async" />
            </picture>
            <canvas class="research-canvas" data-research-canvas aria-hidden="true"></canvas>
            <a class="hero-credit research-credit" href="#reference" aria-label="Visualization from OmniEgoCap; see reference 1">Visualization from <span class="cite-mark">[1]</span></a>
            <div class="research-ui" data-research-ui>
              <button class="rv-play" type="button" data-rv-play aria-label="Play motion" aria-pressed="false">
                <span class="rv-ic-play"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M7 4.6c0-.8.9-1.3 1.6-.9l8 5.4c.6.4.6 1.4 0 1.8l-8 5.4c-.7.4-1.6-.1-1.6-.9V4.6Z"/></svg></span>
                <span class="rv-ic-pause"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="3.5" height="12" rx="1"/><rect x="11.5" y="4" width="3.5" height="12" rx="1"/></svg></span>
              </button>
              <input class="rv-range" type="range" min="0" max="1000" step="1" value="0" data-rv-range aria-label="Scrub through the motion sequence" />
            </div>
          </div>
          <figcaption class="sr-only">Interactive 4D figure. Drag to orbit the camera, then press play or scrub the timeline to move the reconstructed people through their motion sequence.</figcaption>
        </figure>
      </div>
    </section>
  `;
}

function highlightDescription(text, phrases = []) {
  let html = esc(text);
  [...phrases]
    .sort((a, b) => b.length - a.length)
    .forEach((phrase) => {
      const needle = esc(phrase);
      html = html.split(needle).join(`<em>${needle}</em>`);
    });
  return html;
}

function renderProjects() {
  const { projects } = site;
  const visuals = {
    phi: '<canvas class="phi-canvas" data-phi-morph aria-hidden="true"></canvas>',
    nanojax: '<canvas class="phi-canvas ddx-canvas" data-ddx-morph aria-hidden="true"></canvas>',
  };
  return `
    <section class="section projects" id="projects" aria-labelledby="projects-title">
      <div class="projects-track" data-projects-track>
        <div class="projects-sticky" data-projects-sticky>
          <div class="container">
            <header class="section-head reveal">
              <p class="section-kicker"><span class="index">(03)</span><span>${esc(projects.eyebrow)}</span><span class="rule"></span></p>
              <div class="projects-title-row">
                <h2 class="section-title" id="projects-title">${esc(projects.title)}</h2>
                <span class="projects-scribble" aria-hidden="true">(side quests)</span>
              </div>
            </header>
            <div class="showcase-stage" data-showcase-stage>
              ${projects.items
                .map(
                  (item, i) => `
                  <article class="showcase${i === 0 ? ' is-active' : ''}" data-showcase data-index="${i}"${i % 2 ? ' data-flip="true"' : ''} style="opacity:${i === 0 ? 1 : 0}">
                    <div class="showcase-visual showcase-visual--${esc(item.id)}" aria-hidden="true">
                      ${visuals[item.id] || ''}
                    </div>
                    <div class="showcase-body">
                      <h3 class="showcase-name">${esc(item.name)}${item.mark ? `<span class="showcase-mark" aria-hidden="true">${esc(item.mark)}</span>` : ''}</h3>
                      <p class="showcase-desc">${highlightDescription(item.description, item.emphasis)}</p>
                    </div>
                  </article>`,
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderMusic() {
  const { music } = site;
  return `
    <section class="section music" id="music" aria-labelledby="music-title">
      <div class="container">
        <header class="section-head reveal">
          <p class="section-kicker"><span class="index">(04)</span><span>${esc(music.eyebrow)}</span><span class="rule"></span></p>
          <div class="music-title-row">
            <h2 class="section-title" id="music-title">${esc(music.title)}</h2>
            <span class="music-scribble" aria-hidden="true">${esc(music.scribble)}</span>
          </div>
        </header>
        <div class="music-deck reveal">
          <div class="music-copy">
            <div class="music-heading">
              <h3 class="music-work">
                ${esc(music.work)} <em>${esc(music.nickname)}</em>
              </h3>
              <p class="music-by">${esc(music.composer)}</p>
            </div>
            <a class="music-link" href="${esc(music.videoUrl)}" target="_blank" rel="noopener noreferrer">
              <span>Watch on YouTube</span>${icons.arrowUpRight}
            </a>
          </div>
          <div class="music-stage" data-music-deck>
            <div class="music-vinyl" aria-hidden="true">
              <div class="music-vinyl-disc">
                <span class="music-vinyl-label">Ysaÿe<em>Obsession</em></span>
              </div>
            </div>
            <div class="music-media" data-music-media>
              <button class="music-facade" type="button" data-music-play aria-label="Play ${esc(music.videoTitle)}">
                <img src="./music-ysaye.jpg" width="1280" height="720" alt="Violinist playing in a room with three windows and blinds" loading="lazy" decoding="async" />
                <span class="music-facade-shade" aria-hidden="true"></span>
                <span class="music-strings" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
                <span class="music-play" aria-hidden="true"><svg viewBox="0 0 20 20" fill="currentColor"><path d="M7 4.6c0-.8.9-1.3 1.6-.9l8 5.4c.6.4.6 1.4 0 1.8l-8 5.4c-.7.4-1.6-.1-1.6-.9V4.6Z"/></svg></span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
}

function renderReference() {
  return `
    <section class="reference" id="reference" aria-label="Reference">
      <div class="container reference-inner">
        <span class="reference-index">[1]</span>
        <p class="reference-text">
          Kyungwon Cho, Jeonghyeon Na, and Hanbyul Joo.
          <a href="https://kyungwoncho.github.io/OmniEgoCap/" target="_blank" rel="noopener noreferrer"><cite>OmniEgoCap: Device-Agnostic Sequence-Level Egocentric Motion Reconstruction</cite></a>.
          NeurIPS 2026.
          <a href="https://github.com/KyungWonCho/OmniEgoCap" target="_blank" rel="noopener noreferrer">Code</a>.
        </p>
      </div>
    </section>
  `;
}

function renderApp(reduced) {
  return `
    ${renderHeader('home')}
    <main id="main">
      ${renderHero()}
      ${renderAbout()}
      ${renderResearch()}
      ${renderProjects()}
      ${renderMusic()}
      ${renderConnect()}
      ${renderReference()}
    </main>
  `;
}

function init() {
  const app = document.getElementById('app');
  const reduced = prefersReducedMotion();
  app.innerHTML = renderApp(reduced);
  document.body.classList.add('is-ready');

  // ── Hero: opening point cloud + scroll-revealed intro ──────────
  const heroSection = app.querySelector('[data-hero]');
  const heroStage = app.querySelector('[data-hero-stage]');
  let heroScene = null;
  try {
    heroScene = new HeroScene({
      stage: heroStage,
      canvas: heroStage.querySelector('[data-hero-canvas]'),
    });
  } catch (error) {
    console.warn('Hero point cloud could not start:', error);
    heroStage.classList.add('is-fallback');
  }

  // The opening scene fades out over the first screen of scrolling, revealing whoami.
  const updateHeroScroll = () => {
    const h = Math.max(1, heroSection.offsetHeight);
    const p = clamp(window.scrollY / h, 0, 1);
    const fade = 1 - smoothstep(0.06, 0.72, p);
    heroSection.style.setProperty('--hero-fade', fade.toFixed(3));
  };

  // ── Research: interactive 4D mesh viewer (lazy-loaded) ─────────
  const researchFigure = app.querySelector('[data-research-viewer]');
  let researchViewer = null;
  let researchInView = false;
  if (researchFigure) {
    researchViewer = new ResearchViewer({ root: researchFigure, reduced });
    let loadStarted = false;
    const startLoad = () => {
      if (loadStarted) return;
      loadStarted = true;
      researchViewer.init();
    };
    if ('IntersectionObserver' in window) {
      const loadIO = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) { startLoad(); loadIO.disconnect(); }
      }, { rootMargin: '500px 0px' });
      loadIO.observe(researchFigure);

      const viewIO = new IntersectionObserver((entries) => {
        researchInView = entries[0].isIntersecting;
        researchViewer.setActive(researchInView && !document.hidden);
      }, { threshold: 0.04 });
      viewIO.observe(researchFigure);
    } else {
      startLoad();
      researchInView = true;
      researchViewer.setActive(true);
    }
    document.addEventListener('visibilitychange', () => {
      researchViewer.setActive(researchInView && !document.hidden);
    });
  }

  // ── Projects: point cloud → loop-form φ morph ──────────────────
  const phiCanvas = app.querySelector('[data-phi-morph]');
  const phiMorph = phiCanvas ? initPhiMorph(phiCanvas) : null;
  const ddxCanvas = app.querySelector('[data-ddx-morph]');
  const ddxMorph = ddxCanvas ? initDdxMorph(ddxCanvas) : null;

  // ── Music: click-to-play YouTube facade (privacy-enhanced embed) ──
  const musicPlay = app.querySelector('[data-music-play]');
  if (musicPlay) {
    musicPlay.addEventListener('click', () => {
      const media = musicPlay.closest('[data-music-media]');
      if (!media) return;
      const iframe = document.createElement('iframe');
      iframe.className = 'music-iframe';
      iframe.src = `https://www.youtube-nocookie.com/embed/${site.music.videoId}?autoplay=1&rel=0&modestbranding=1`;
      iframe.title = site.music.videoTitle;
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.setAttribute('allowfullscreen', '');
      media.replaceChildren(iframe);
      media.closest('[data-music-deck]')?.classList.add('is-playing');
    });
  }

  // ── Projects: scroll morphs Phi into NanoJAX in place ──────────
  const projectsTrack = app.querySelector('[data-projects-track]');
  const projectsSticky = app.querySelector('[data-projects-sticky]');
  const showcaseStage = app.querySelector('[data-showcase-stage]');
  const showcaseSlides = [...app.querySelectorAll('[data-showcase]')];
  const slideVisual = showcaseSlides.map((el) => el.querySelector('.showcase-visual'));
  const slideBody = showcaseSlides.map((el) => el.querySelector('.showcase-body'));
  const updateProjectsScroll = () => {
    if (!projectsTrack || showcaseSlides.length < 2) return;
    const stickyH = projectsSticky?.offsetHeight || window.innerHeight;
    const span = Math.max(1, projectsTrack.offsetHeight - stickyH);
    const p = clamp(-projectsTrack.getBoundingClientRect().top / span, 0, 1);
    if (reduced) {
      showcaseSlides.forEach((el, i) => {
        const on = i === 0 ? p < 0.5 : p >= 0.5;
        el.style.opacity = on ? '1' : '0';
        el.style.transform = 'none';
        el.style.pointerEvents = on ? 'auto' : 'none';
        slideVisual[i] && (slideVisual[i].style.transform = 'none');
        slideBody[i] && (slideBody[i].style.transform = 'none');
        el.classList.toggle('is-active', on);
      });
      const rectR = projectsTrack.getBoundingClientRect();
      const inViewR = rectR.top < window.innerHeight * 0.9 && rectR.bottom > window.innerHeight * 0.15;
      const activeR = p >= 0.5 ? 1 : 0;
      if (activeR !== lastProjectIndex) {
        lastProjectIndex = activeR;
        if (inViewR) (activeR === 0 ? phiMorph : ddxMorph)?.replay?.();
      }
      return;
    }
    // Text morphs into text and the point clouds morph into each other in the
    // same slots, then the incoming slide settles into the mirrored columns.
    const out = smoothstep(0.14, 0.63, p);
    const inn = smoothstep(0.37, 0.86, p);
    const settle = smoothstep(0.44, 0.94, p);
    const s0 = showcaseSlides[0];
    const s1 = showcaseSlides[1];
    s0.style.opacity = (1 - out).toFixed(3);
    s0.style.transform = 'none';
    s1.style.opacity = inn.toFixed(3);
    s1.style.transform = 'none';

    const isWide = window.matchMedia('(min-width: 961px)').matches;
    let flipShift = 0;
    if (isWide && showcaseStage) {
      const W = showcaseStage.clientWidth;
      const gap = parseFloat(getComputedStyle(showcaseStage).columnGap || '0') || 0;
      flipShift = ((W - gap) * 1.02) / 2 + gap;
    }
    const offset = flipShift * (1 - settle);
    if (slideVisual[0]) slideVisual[0].style.transform = 'none';
    if (slideBody[0]) slideBody[0].style.transform = 'none';
    if (slideVisual[1]) slideVisual[1].style.transform = `translate3d(${(-offset).toFixed(2)}px, 0, 0)`;
    if (slideBody[1]) slideBody[1].style.transform = `translate3d(${offset.toFixed(2)}px, 0, 0)`;

    const nanoOn = p >= 0.5;
    s0.style.pointerEvents = nanoOn ? 'none' : 'auto';
    s1.style.pointerEvents = nanoOn ? 'auto' : 'none';
    s0.classList.toggle('is-active', !nanoOn);
    s1.classList.toggle('is-active', nanoOn);

    // Replay the scatter → glyph assembly whenever the active project changes
    // (and the first time the section scrolls into view).
    const rect = projectsTrack.getBoundingClientRect();
    const inView = rect.top < window.innerHeight * 0.9 && rect.bottom > window.innerHeight * 0.15;
    const activeIdx = nanoOn ? 1 : 0;
    if (activeIdx !== lastProjectIndex) {
      lastProjectIndex = activeIdx;
      if (inView) {
        (activeIdx === 0 ? phiMorph : ddxMorph)?.replay?.();
      }
    }
  };
  let lastProjectIndex = -1;

  // ── Header, active nav, hero scroll progress ───────────────────
  const header = app.querySelector('[data-header]');
  const navLinks = [...app.querySelectorAll('[data-nav-id]')];
  const setCurrent = (id) => {
    navLinks.forEach((a) => {
      const active = a.dataset.navId === id;
      a.classList.toggle('is-current', active);
      if (active) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  };
  const updateCurrentSection = () => {
    const probe = window.innerHeight * 0.45;
    let current = 'home';
    for (const id of ['about', 'research', 'projects', 'music', 'connect']) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top <= probe) current = id;
    }
    setCurrent(current);
  };

  let scrollTicking = false;
  const onScroll = () => {
    scrollTicking = false;
    header.classList.toggle('is-scrolled', window.scrollY > 28);
    updateHeroScroll();
    updateProjectsScroll();
    updateCurrentSection();
  };
  window.addEventListener('scroll', () => {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(onScroll);
    }
  }, { passive: true });
  onScroll();
  window.addEventListener('resize', onScroll, { passive: true });

  // ── Scroll reveals for sections below the hero ─────────────────
  const revealEls = [...app.querySelectorAll('.reveal')];
  if (reduced || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const revealIO = new IntersectionObserver((entries, obs) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          obs.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -7% 0px', threshold: 0.08 });
    revealEls.forEach((el) => revealIO.observe(el));
  }

  // ── Pause the hero cloud when off screen or the tab is hidden ──
  let heroInView = true;
  const syncHero = () => heroScene?.setWanted(heroInView && !document.hidden);

  if ('IntersectionObserver' in window) {
    const heroIO = new IntersectionObserver((entries) => {
      heroInView = entries[0].isIntersecting;
      syncHero();
    }, { threshold: 0.02 });
    heroIO.observe(heroSection);
  }
  document.addEventListener('visibilitychange', syncHero);
}

init();
