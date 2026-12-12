/* Singarajah module: curtain hero, scroll reveals and the interactive dressing room.
   Self-contained: it touches nothing outside [data-sg-root], so the theme's components and GSAP sections are left alone. */
(() => {
  const root = document.querySelector('[data-sg-root]');
  if (!root || root.dataset.sgInit) return;
  root.dataset.sgInit = '1';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the module is split in two roots around the costume Runway / Hand Rail sections; every selector is sg- prefixed
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const SVGNS = 'http://www.w3.org/2000/svg';

  /* ---------- text splitting ---------- */
  function splitChars(el) {
    const words = el.textContent.trim().split(/\s+/);
    let i = 0;
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words
      .map((w) => `<span class="sg-word" aria-hidden="true">${[...w].map((c) => `<span class="sg-ch" style="--i:${i++}">${c}</span>`).join('')}</span>`)
      .join(' ');
  }
  function splitWords(el) {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map((w, i) => `<span class="sg-w" aria-hidden="true" style="--i:${i}">${w}</span>`).join(' ');
  }
  $$('[data-sg-split]').forEach(splitChars);
  $$('[data-sg-words]').forEach(splitWords);

  /* ---------- curtains open once fonts are in ---------- */
  const ready = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));
  if (reduce) root.classList.add('is-ready');
  else Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 700))]).then(ready);

  /* ---------- scroll reveals ---------- */
  // "unfurl" elements start fully clipped, which gives them no intersection area, so their parent is watched instead
  const watch = new Map();
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      (watch.get(e.target) || []).forEach((el) => el.classList.add('is-in'));
      io.unobserve(e.target);
    }),
    { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
  );
  $$('[data-sg-reveal], .sg-quote, .sg-bolt').forEach((el) => {
    const t = el.dataset.sgReveal === 'unfurl' ? el.parentElement : el;
    if (!watch.has(t)) { watch.set(t, []); io.observe(t); }
    watch.get(t).push(el);
  });

  /* ---------- marquee pause ---------- */
  const marquee = $('[data-sg-marquee]');
  $('[data-sg-marquee-toggle]')?.addEventListener('click', (e) => {
    const paused = marquee.classList.toggle('is-paused');
    e.currentTarget.setAttribute('aria-pressed', String(paused));
    e.currentTarget.setAttribute('aria-label', paused ? 'Play marquee' : 'Pause marquee');
  });

  $$('[data-sg-scrollto]').forEach((a) =>
    a.addEventListener('click', (e) => {
      const t = document.querySelector(a.getAttribute('href'));
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    })
  );

  /* ---------- dressing room ---------- */
  const ORDER = ['kurta', 'bundi', 'mala', 'stole', 'turban'];
  const LABEL = { kurta: 'kurta', bundi: 'bundi', mala: 'mala', stole: 'stole', turban: 'pagri' };
  const state = {
    kurta: { on: false, c: '#F3ECDD', n: 'Ivory' },
    bundi: { on: false, c: '#1F5E5B', n: 'Teal' },
    mala: { on: false, c: '#F2EBDD', n: 'Pearl' },
    stole: { on: false, c: '#C9A962', n: 'Gold' },
    turban: { on: false, c: '#D98A2B', n: 'Saffron' },
  };
  const layer = (g) => $(`.sg-layer[data-garment="${g}"]`);
  const stageWrap = $('.sg-stage-wrap');
  const stage = $('[data-sg-stage]');
  const lookEl = $('[data-sg-look]');
  const tagEl = $('[data-sg-look-tag]');

  // pearls: three strands hanging from the collar, plus an emerald pendant
  const pearls = $('[data-sg-pearls]');
  if (pearls) {
    let i = 0;
    [[250, 13], [282, 15], [314, 17]].forEach(([depth, n]) => {
      const p0 = { x: 176, y: 138 }, c = { x: 200, y: depth }, p1 = { x: 224, y: 138 };
      for (let k = 0; k <= n; k++) {
        const t = k / n, u = 1 - t;
        const x = u * u * p0.x + 2 * u * t * c.x + t * t * p1.x;
        const y = u * u * p0.y + 2 * u * t * c.y + t * t * p1.y;
        const g = document.createElementNS(SVGNS, 'g');
        g.setAttribute('class', 'sg-pearl');
        // string from both shoulders toward the centre
        g.style.setProperty('--i', String(Math.min(k, n - k) * 3 + (i % 3)));
        g.innerHTML = `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" class="sg-pearl__bead"/><circle cx="${(x - 1).toFixed(1)}" cy="${(y - 1.1).toFixed(1)}" r="1" class="sg-pearl__hi"/>`;
        pearls.appendChild(g);
      }
      i++;
    });
    const pend = document.createElementNS(SVGNS, 'path');
    pend.setAttribute('class', 'sg-pendant');
    pend.setAttribute('d', 'M200 226c6 8 8 14 8 18a8 8 0 0 1-16 0c0-4 2-10 8-18z');
    pearls.appendChild(pend);
  }

  ORDER.forEach((g) => {
    layer(g)?.style.setProperty('--c', state[g].c);
    markSwatch(g);
  });

  function markSwatch(g) {
    $$(`.sg-swatch[data-g="${g}"]`).forEach((s) => s.setAttribute('aria-pressed', String(s.dataset.c === state[g].c)));
  }

  function describe() {
    const on = ORDER.filter((g) => state[g].on);
    if (!on.length) return 'An undressed form, waiting.';
    const s = (g) => `${state[g].n} ${LABEL[g]}`;
    let txt = '';
    const k = state.kurta.n.toLowerCase();
    if (state.bundi.on && state.kurta.on) txt = `${s('bundi')} over ${/^[aeiou]/.test(k) ? 'an' : 'a'} ${k} kurta`;
    else txt = on.filter((g) => g === 'bundi' || g === 'kurta').map(s).join('');
    const extras = on.filter((g) => !['bundi', 'kurta'].includes(g)).map(s);
    if (txt && extras.length) txt += ', with ' + listJoin(extras);
    else if (!txt) txt = listJoin(extras);
    return txt.charAt(0).toUpperCase() + txt.slice(1) + '.';
  }
  const listJoin = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);

  function refreshLook() {
    const txt = describe();
    if (lookEl.textContent !== txt) {
      lookEl.textContent = txt;
      lookEl.classList.remove('is-swap'); void lookEl.offsetWidth; lookEl.classList.add('is-swap');
    }
    const tag = state.bundi.on ? `${state.bundi.n} Silken Bird` : state.kurta.on ? `${state.kurta.n} Kurta` : ORDER.some((g) => state[g].on) ? 'The Atelier' : 'The Form';
    if (tagEl.textContent !== tag) {
      tagEl.textContent = tag;
      tagEl.classList.remove('is-bump'); void tagEl.offsetWidth; tagEl.classList.add('is-bump');
    }
  }

  function setWear(g, on) {
    state[g].on = on;
    layer(g)?.classList.toggle('is-on', on);
    const btn = $(`[data-sg-wear="${g}"]`);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? 'Remove' : 'Wear';
    $(`.sg-step[data-step="${g}"]`).classList.toggle('is-on', on);
    refreshLook();
  }

  /** Change a garment's fabric. If it is being worn the new colour spreads like dye from `pt` (SVG units). */
  function dye(g, c, n, pt) {
    const L = layer(g);
    if (!L) return;
    const was = state[g].c;
    state[g].c = c; state[g].n = n;
    markSwatch(g);
    if (!state[g].on) { L.style.setProperty('--c', c); setWear(g, true); return; }
    refreshLook();
    if (was === c) return;
    if (g === 'mala') {
      L.style.setProperty('--c', c);
      L.classList.remove('is-restring'); void L.getBoundingClientRect(); L.classList.add('is-restring');
      return;
    }
    const ripple = L.querySelector('.sg-ripple');
    if (!ripple || reduce) { L.style.setProperty('--c', c); return; }
    if (pt) { ripple.setAttribute('cx', pt.x.toFixed(1)); ripple.setAttribute('cy', pt.y.toFixed(1)); }
    L.style.setProperty('--dye', c);
    ripple.classList.remove('is-dyeing');
    void ripple.getBoundingClientRect();
    ripple.classList.add('is-dyeing');
    clearTimeout(ripple._t);
    ripple._t = setTimeout(() => {
      L.style.setProperty('--c', c);
      ripple.classList.remove('is-dyeing');
    }, 920);
  }

  $$('[data-sg-wear]').forEach((b) => b.addEventListener('click', () => setWear(b.dataset.sgWear, !state[b.dataset.sgWear].on)));

  let suppressClick = false;
  $$('.sg-swatch').forEach((s) =>
    s.addEventListener('click', () => {
      if (suppressClick) { suppressClick = false; return; }
      dye(s.dataset.g, s.dataset.c, s.dataset.n);
    })
  );

  // sequenced dress / undress
  let seq = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
  const dressBtn = $('[data-sg-dressall]');
  dressBtn.addEventListener('click', async () => {
    const my = ++seq;
    for (const g of ORDER) {
      if (my !== seq) return;
      if (!state[g].on) { setWear(g, true); await wait(620); }
    }
  });
  $('[data-sg-undress]').addEventListener('click', async () => {
    const my = ++seq;
    for (const g of [...ORDER].reverse()) {
      if (my !== seq) return;
      if (state[g].on) { setWear(g, false); await wait(220); }
    }
  });

  /* ---------- drag a swatch onto the mannequin ---------- */
  const toSvg = (x, y, g) => {
    const svg = layer(g);
    const m = svg && svg.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(x, y).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const overStage = (x, y) => {
    const r = stageWrap.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  $$('.sg-swatch').forEach((s) => {
    let start = null, ghost = null;
    s.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    s.addEventListener('pointermove', (e) => {
      if (!start || e.pointerId !== start.id) return;
      if (!ghost) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
        try { s.setPointerCapture(e.pointerId); } catch {}
        ghost = document.createElement('div');
        ghost.className = 'sg-ghost';
        ghost.style.setProperty('--sw', s.dataset.c);
        root.appendChild(ghost);
        s.classList.add('is-dragging');
      }
      ghost.style.transform = `translate(${e.clientX - 23}px, ${e.clientY - 23}px) rotate(${(e.clientX - start.x) * 0.05}deg)`;
      stageWrap.classList.toggle('is-drop', overStage(e.clientX, e.clientY));
    });
    const end = (e) => {
      if (!start) return;
      if (ghost) {
        suppressClick = true;
        setTimeout(() => (suppressClick = false), 0);
        if (e.type === 'pointerup' && overStage(e.clientX, e.clientY)) dye(s.dataset.g, s.dataset.c, s.dataset.n, toSvg(e.clientX, e.clientY, s.dataset.g));
        ghost.remove(); ghost = null;
        s.classList.remove('is-dragging');
        stageWrap.classList.remove('is-drop');
      }
      start = null;
    };
    s.addEventListener('pointerup', end);
    s.addEventListener('pointercancel', end);
  });

  /* ---------- the form turns gently toward the pointer ---------- */
  if (!reduce && stage) {
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const tick = () => {
      cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08;
      stage.style.setProperty('--ry', (cx * 7).toFixed(2) + 'deg');
      stage.style.setProperty('--rx', (-cy * 3).toFixed(2) + 'deg');
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.001 ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    stageWrap.addEventListener('pointermove', (e) => {
      const r = stageWrap.getBoundingClientRect();
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      kick();
    });
    stageWrap.addEventListener('pointerleave', () => { tx = ty = 0; kick(); });
  }

  /* ---------- fabric bolts cut the bundi ---------- */
  $$('[data-sg-bolt]').forEach((b) =>
    b.addEventListener('click', () => {
      $$('[data-sg-bolt]').forEach((o) => o.classList.toggle('is-picked', o === b));
      const target = $('#sg-dress');
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      setTimeout(() => {
        if (!state.kurta.on) setWear('kurta', true);
        dye('bundi', b.dataset.c, b.dataset.n);
      }, reduce ? 0 : 750);
    })
  );

  /* ---------- costume Hand Rail: its "Style it" button closes the look-closer view, then opens the dressing room ---------- */
  document.addEventListener('click', (e) => {
    // the rail script moves its focus dialog to <body>, so match the button itself rather than .sg-rail
    const btn = e.target.closest('[data-sr-factionbtn], .sg-rail .sr-cta, .sg-runway .rw__item a');
    if (!btn || btn.getAttribute('href') !== '#sg-dress') return;
    e.preventDefault();
    const close = btn.closest('[data-sr-focus]')?.querySelector('.sr-focus-close');
    if (close) close.click();
    setTimeout(() => $('#sg-dress').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }), close ? 450 : 0);
  }, true);

  refreshLook();
})();
