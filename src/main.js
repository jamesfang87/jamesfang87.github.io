import '@fontsource-variable/space-grotesk';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/sacramento';
import './styles.css';

import { site } from './data/site.js';
import { renderHeader, renderConnect, icons } from './shared.js';
import { initProjectsGlyph } from './lib/projectsGlyph.js';
import { initProjectsText } from './lib/projectsText.js';
import {
  escapeHtml as esc,
  prefersReducedMotion,
  clamp,
  smoothstep,
} from './lib/utils.js';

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

function projectCopyState(item, i) {
  return `
    <div class="copy-state" data-copy-static-state="${i}" style="opacity:${i === 0 ? 1 : 0}">
      <h3 class="showcase-name">${esc(item.name)}${item.mark ? `<span class="showcase-mark" aria-hidden="true">${esc(item.mark)}</span>` : ''}</h3>
      <p class="showcase-desc">${highlightDescription(item.description, item.emphasis)}</p>
    </div>`;
}

function renderProjects() {
  const { projects } = site;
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
              <div class="showcase-visual" data-projects-slot aria-hidden="true"></div>
              <canvas class="projects-glyph-canvas" data-projects-canvas aria-hidden="true"></canvas>
              <div class="projects-copy" data-projects-copy>
                <div class="copy-static" data-copy-static>
                  ${projects.items.map((item, i) => projectCopyState(item, i)).join('')}
                </div>
                <div class="copy-measure" data-copy-measure aria-hidden="true"></div>
                <div class="copy-live" data-copy-live aria-hidden="true"></div>
                <div class="projects-links" data-projects-links>
                  ${projects.items.map((item, i) => `<a class="project-link${item.mark ? ' project-link--glyph' : ''}${i === 0 ? ' is-active' : ''}" data-project-link="${i}" href="${esc(item.repo)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(item.name)} on GitHub"${i === 0 ? '' : ' tabindex="-1"'}><span>${item.mark ? `<span class="project-link-glyph">${esc(item.mark)}</span> on GitHub` : `${esc(item.name)} on GitHub`}</span>${icons.arrowUpRight}</a>`).join('')}
                </div>
              </div>
              <div class="sr-only">
                ${projects.items.map((item) => `<h3>${esc(item.name)}</h3><p>${esc(item.description)}</p>`).join('')}
              </div>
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
            <span class="music-notes" aria-hidden="true">
              <svg viewBox="0 0 24 36" fill="none"><ellipse cx="7.5" cy="28" rx="6" ry="4.6" transform="rotate(-20 7.5 28)" fill="currentColor"/><path d="M12.6 27V4.5L21 7.2v5.4l-5.7-1.7V27" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>
              <svg viewBox="0 0 40 36" fill="none"><ellipse cx="9" cy="28" rx="6" ry="4.6" transform="rotate(-20 9 28)" fill="currentColor"/><ellipse cx="27" cy="25" rx="6" ry="4.6" transform="rotate(-20 27 25)" fill="currentColor"/><path d="M14 27V7l18-3v21M14 12l18-3" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>
            </span>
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
              <span>Watch me on YouTube</span>${icons.arrowUpRight}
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

function renderApp(reduced) {
  return `
    ${renderHeader('home')}
    <div id="top"></div>
    <main id="main">
      ${renderAbout()}
      ${renderResearch()}
      ${renderProjects()}
      ${renderMusic()}
      ${renderConnect()}
    </main>
  `;
}

function init() {
  const app = document.getElementById('app');
  const reduced = prefersReducedMotion();
  app.innerHTML = renderApp(reduced);
  document.body.classList.add('is-ready');

  // ── Projects: scroll-driven point-cloud glyph + text morph ──────
  const projectsTrack = app.querySelector('[data-projects-track]');
  const projectsSticky = app.querySelector('[data-projects-sticky]');
  const showcaseStage = app.querySelector('[data-showcase-stage]');
  const projectsCopy = app.querySelector('[data-projects-copy]');
  const projectsGlyph = showcaseStage ? initProjectsGlyph(showcaseStage) : null;
  const projectsText = projectsCopy ? initProjectsText(projectsCopy, reduced) : null;
  let projectsWasInView = false;
  const projectLinks = [...app.querySelectorAll('[data-project-link]')];
  const updateProjectsScroll = () => {
    if (!projectsTrack) return;
    const stickyH = projectsSticky?.offsetHeight || window.innerHeight;
    const span = Math.max(1, projectsTrack.offsetHeight - stickyH);
    const rect = projectsTrack.getBoundingClientRect();
    const p = clamp(-rect.top / span, 0, 1);
    projectsGlyph?.setProgress(p);
    projectsText?.setProgress(p);
    const activeProject = p >= 0.5 ? 1 : 0;
    projectLinks.forEach((link, i) => {
      const on = i === activeProject;
      link.classList.toggle('is-active', on);
      link.tabIndex = on ? 0 : -1;
    });

    const settle = smoothstep(0.44, 0.94, p);
    let shift = 0;
    if (window.matchMedia('(min-width: 961px)').matches && showcaseStage) {
      const W = showcaseStage.clientWidth;
      const gap = parseFloat(getComputedStyle(showcaseStage).columnGap || '0') || 0;
      shift = ((W - gap) / 2 + gap) * settle;
    }
    if (projectsCopy) {
      projectsCopy.style.transform = shift
        ? `translate3d(${(-shift).toFixed(2)}px, 0, 0)`
        : 'translate3d(0, 0, 0)';
    }

    const inView = rect.top < window.innerHeight * 0.9 && rect.bottom > window.innerHeight * 0.15;
    if (inView && !projectsWasInView) {
      projectsGlyph?.assemble();
    }
    projectsWasInView = inView;
  };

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

  // ── Header, active nav, scroll progress ────────────────────────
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

  // ── Scroll reveals for sections ────────────────────────────────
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
}

init();
