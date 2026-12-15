import { site } from './data/site.js';
import { escapeHtml as esc } from './lib/utils.js';

export const icons = {
  arrowUpRight: `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.5 11.5 11.5 4.5M5.5 4.5h6v6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  replay: `<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3.2 9a5.8 5.8 0 1 0 1.7-4.1M3.2 3.6v3.2H6.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

export function renderHeader(page = 'home') {
  const { nav } = site;
  return `
    <header class="site-header" data-header>
      <div class="header-inner">
        <nav class="main-nav" aria-label="Primary">
          ${nav
            .map((item) => {
              const active = item.id === page;
              return `<a href="${esc(item.href)}" data-nav-id="${esc(item.id)}"${active ? ' class="is-current" aria-current="page"' : ''}>${esc(item.label)}</a>`;
            })
            .join('')}
        </nav>
      </div>
    </header>
  `;
}

export function renderConnect() {
  const { connect, name, affiliation } = site;
  return `
    <section class="connect" id="connect" aria-labelledby="connect-title">
      <div class="container">
        <p class="section-kicker connect-kicker reveal"><span class="index">(05)</span><span>${esc(connect.eyebrow)}</span><span class="rule"></span><span>LinkedIn · GitHub · Email</span></p>
        <div class="connect-inner">
          <div class="connect-copy reveal">
            <h2 class="connect-title" id="connect-title">${esc(connect.title)} <em>${esc(connect.titleItalic)}</em></h2>
            <p class="connect-intro">${esc(connect.intro)}</p>
            <p class="connect-sig">${esc(name)} <span>·</span> ${esc(affiliation)}</p>
          </div>
          <div class="connect-links reveal" style="--reveal-delay:100ms">
            ${connect.links
              .map(
                (link, i) => `
                <a class="connect-link" href="${esc(link.href)}" target="_blank" rel="noopener noreferrer">
                  <span class="cl-index">${String(i + 1).padStart(2, '0')}</span>
                  <span class="cl-body">
                    <span class="cl-label">${esc(link.label)}</span>
                    <span class="cl-handle">${esc(link.handle)}</span>
                  </span>
                  <span class="cl-note">${esc(link.note)}</span>
                  <span class="cl-arrow">${icons.arrowUpRight}</span>
                </a>`,
              )
              .join('')}
          </div>
        </div>
      </div>
    </section>
  `;
}
