import { clamp, easeInOutCubic, smoothstep, mulberry32 } from './utils.js';

// Manim-style text morph between scroll-driven content states.
// Shared characters fly along curved arcs to their new positions while
// unmatched characters drift out / fade in with a slight stagger.

function wrapChars(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    const text = node.nodeValue || '';
    if (!text.trim()) return;
    const frag = document.createDocumentFragment();
    for (const ch of text) {
      if (/\s/.test(ch)) {
        frag.appendChild(document.createTextNode(ch));
      } else {
        const span = document.createElement('span');
        span.className = 'ch';
        span.textContent = ch;
        frag.appendChild(span);
      }
    }
    node.parentNode.replaceChild(frag, node);
  });
}

function lcsPairs(a, b) {
  const n = a.length, m = b.length;
  if (!n || !m) return [];
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i].ch === b[j].ch
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const pairs = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i].ch === b[j].ch) { pairs.push([i, j]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

function createTokenSpan(info, live) {
  const s = document.createElement('span');
  s.className = 'ch-token';
  s.textContent = info.ch;
  s.style.fontFamily = info.style.fontFamily;
  s.style.fontSize = info.style.fontSize;
  s.style.fontStyle = info.style.fontStyle;
  s.style.fontWeight = info.style.fontWeight;
  s.style.letterSpacing = info.style.letterSpacing;
  s.style.color = info.style.color;
  s.style.width = `${info.rect.w}px`;
  s.style.height = `${info.rect.h}px`;
  live.appendChild(s);
  return s;
}

function place(span, info, cx, cy, rot, scale, opacity) {
  const px = cx - info.rect.w / 2;
  const py = cy - info.rect.h / 2;
  span.style.transform =
    `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
  span.style.opacity = opacity.toFixed(3);
}

/**
 * Scroll-driven character morph for copies with multiple states.
 * Static markup provides the crisp rest states (and accessible text);
 * the token layer takes over while scrolling between states.
 */
export function initTextMorph(root, reduced = false) {
  const staticWrap = root.querySelector('[data-copy-static]');
  const stateEls = [...root.querySelectorAll('[data-copy-static-state]')];
  const measure = root.querySelector('[data-copy-measure]');
  const live = root.querySelector('[data-copy-live]');
  if (!staticWrap || !measure || !live || stateEls.length < 2) return null;

  let layers = [];
  let lastP = 0;
  let rebuildRaf = 0;

  function collectStates() {
    measure.innerHTML = '';
    const clones = stateEls.map((el) => {
      const clone = el.cloneNode(true);
      clone.removeAttribute('style');
      wrapChars(clone);
      measure.appendChild(clone);
      return clone;
    });
    const rootRect = root.getBoundingClientRect();
    return clones.map((clone) => {
      const chars = [];
      clone.querySelectorAll('.ch').forEach((node) => {
        const r = node.getBoundingClientRect();
        if (r.width < 0.01 || r.height < 0.01) return;
        const cs = getComputedStyle(node);
        chars.push({
          ch: node.textContent,
          group: node.closest('.showcase-name, .research-title') ? 'title' : 'desc',
          rect: { x: r.left - rootRect.left, y: r.top - rootRect.top, w: r.width, h: r.height },
          style: {
            fontFamily: cs.fontFamily,
            fontSize: cs.fontSize,
            fontStyle: cs.fontStyle,
            fontWeight: cs.fontWeight,
            letterSpacing: cs.letterSpacing,
            color: cs.color,
          },
        });
      });
      return chars;
    });
  }

  function buildPairTokens(A, B, layerEl, seed) {
    const tokens = [];
    const rnd = mulberry32(seed);

    ['title', 'desc'].forEach((group) => {
      const src = A.filter((c) => c.group === group);
      const dst = B.filter((c) => c.group === group);
      const pairs = lcsPairs(src, dst);
      const matchedA = new Set(pairs.map((p) => p[0]));
      const matchedB = new Set(pairs.map((p) => p[1]));
      const delayMax = group === 'title' ? 0.1 : 0.22;
      const denom = Math.max(src.length, dst.length, 1);

      pairs.forEach(([i, j]) => {
        const a = src[i], b = dst[j];
        const acx = a.rect.x + a.rect.w / 2, acy = a.rect.y + a.rect.h / 2;
        const bcx = b.rect.x + b.rect.w / 2, bcy = b.rect.y + b.rect.h / 2;
        const dx = bcx - acx, dy = bcy - acy;
        const dist = Math.hypot(dx, dy) || 1;
        const sign = rnd() < 0.5 ? -1 : 1;
        const amp = Math.min(42, 12 + dist * 0.22) * (0.55 + rnd() * 0.6) * sign;
        tokens.push({
          kind: 'pair',
          group,
          src: a,
          dst: b,
          sSpan: createTokenSpan(a, layerEl),
          dSpan: createTokenSpan(b, layerEl),
          acx, acy, bcx, bcy,
          nx: -dy / dist,
          ny: dx / dist,
          amp,
          rot: (rnd() - 0.5) * 26,
          delay: (j / denom) * delayMax,
        });
      });

      src.forEach((a, i) => {
        if (matchedA.has(i)) return;
        const ang = rnd() * Math.PI * 2;
        tokens.push({
          kind: 'out',
          group,
          src: a,
          sSpan: createTokenSpan(a, layerEl),
          cx: a.rect.x + a.rect.w / 2,
          cy: a.rect.y + a.rect.h / 2,
          dx: Math.cos(ang),
          dy: Math.sin(ang) - 0.35,
          amp: 14 + rnd() * 24,
          rot: (rnd() - 0.5) * 36,
          delay: (i / Math.max(src.length, 1)) * 0.14,
        });
      });

      dst.forEach((b, j) => {
        if (matchedB.has(j)) return;
        const ang = rnd() * Math.PI * 2;
        tokens.push({
          kind: 'in',
          group,
          dst: b,
          dSpan: createTokenSpan(b, layerEl),
          cx: b.rect.x + b.rect.w / 2,
          cy: b.rect.y + b.rect.h / 2,
          dx: Math.cos(ang),
          dy: Math.sin(ang) - 0.35,
          amp: 14 + rnd() * 24,
          rot: (rnd() - 0.5) * 32,
          delay: (j / Math.max(dst.length, 1)) * delayMax,
        });
      });
    });
    return tokens;
  }

  function buildTokens(states) {
    live.innerHTML = '';
    layers.forEach((layer) => {
      if (layer.el !== live) layer.el.remove();
    });
    layers = [];
    for (let k = 0; k < states.length - 1; k++) {
      let el = live;
      if (k > 0) {
        el = document.createElement('div');
        el.className = 'copy-live';
        root.appendChild(el);
      }
      el.style.opacity = '0';
      layers.push({
        el,
        tokens: buildPairTokens(states[k], states[k + 1], el, 20261231 + k * 7919),
      });
    }
  }

  function updateTokens(tokens, tTitle, tDesc) {
    const params = { title: tTitle, desc: tDesc };
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const t = params[tok.group];
      const te = easeInOutCubic(
        clamp((t - tok.delay) / Math.max(0.0001, 1 - tok.delay), 0, 1),
      );
      if (tok.kind === 'pair') {
        const arc = Math.sin(Math.PI * te);
        const cx = tok.acx + (tok.bcx - tok.acx) * te + tok.nx * tok.amp * arc;
        const cy = tok.acy + (tok.bcy - tok.acy) * te + tok.ny * tok.amp * arc;
        const rot = tok.rot * arc;
        const sc = 1 + 0.1 * arc;
        place(tok.sSpan, tok.src, cx, cy, rot, sc, 1 - te);
        place(tok.dSpan, tok.dst, cx, cy, rot, sc, te);
      } else if (tok.kind === 'out') {
        const arc = Math.sin(Math.PI * te);
        const cx = tok.cx + tok.dx * tok.amp * (te + arc * 0.25);
        const cy = tok.cy + tok.dy * tok.amp * (te + arc * 0.25);
        place(tok.sSpan, tok.src, cx, cy, tok.rot * te, 1 - 0.26 * te, 1 - te);
      } else {
        const remain = 1 - te;
        const cx = tok.cx + tok.dx * tok.amp * (remain + Math.sin(Math.PI * te) * 0.2);
        const cy = tok.cy + tok.dy * tok.amp * (remain + Math.sin(Math.PI * te) * 0.2);
        place(tok.dSpan, tok.dst, cx, cy, tok.rot * remain, 0.74 + 0.26 * te, te);
      }
    }
  }

  function apply(p) {
    const n = stateEls.length;
    const hideAll = () => {
      stateEls.forEach((el) => { el.style.opacity = '0'; });
      layers.forEach((layer) => { layer.el.style.opacity = '0'; });
    };
    if (reduced) {
      const idx = Math.min(n - 1, Math.round(p * (n - 1)));
      hideAll();
      stateEls[idx].style.opacity = '1';
      return;
    }
    const u = p * (n - 1);
    const pairIdx = Math.min(n - 2, Math.floor(u));
    const local = clamp(u - pairIdx, 0, 1);
    hideAll();
    if (local <= 0.012 || local >= 0.985) {
      const idx = local <= 0.012 ? pairIdx : pairIdx + 1;
      stateEls[idx].style.opacity = '1';
      return;
    }
    const layer = layers[pairIdx];
    if (!layer) return;
    layer.el.style.opacity = '1';
    updateTokens(
      layer.tokens,
      smoothstep(0.08, 0.74, local),
      smoothstep(0.13, 0.86, local),
    );
  }

  function rebuild() {
    rebuildRaf = 0;
    const states = collectStates();
    measure.innerHTML = '';
    buildTokens(states);
    apply(lastP);
  }

  function scheduleRebuild() {
    if (rebuildRaf) return;
    rebuildRaf = requestAnimationFrame(rebuild);
  }

  function setProgress(v) {
    lastP = clamp(v, 0, 1);
    apply(lastP);
  }

  // Initial layout needs the web fonts in place to measure real glyph rects.
  rebuild();
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => { if (!rebuildRaf) rebuild(); });
  }
  const ro = new ResizeObserver(scheduleRebuild);
  ro.observe(root);

  return {
    setProgress,
    refresh: scheduleRebuild,
    destroy() {
      ro.disconnect();
      cancelAnimationFrame(rebuildRaf);
      layers.forEach((layer) => {
        if (layer.el !== live) layer.el.remove();
      });
    },
  };
}
