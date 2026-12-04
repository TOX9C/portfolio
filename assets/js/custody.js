/* tox9c, Chain of Custody: a twisting silk ribbon revealed by scroll, evidence stamps, plate toggles, glide scroll and the Baghdad clock. */
(() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const DRAW_LINE = 0.72;   // the ribbon's tip follows this fraction of the viewport height
  const STEP = 3;           // sampling step along the centre line, px
  const WIDTH = 15;         // ribbon width at full face, px
  const TWIST = 540;        // length of ribbon between two twists, px
  const MIN_HALF = 0.7;     // half-width at the thinnest point of a twist, px
  const LOOP_R = 24;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hall = document.querySelector('.hall');
  const svg = document.querySelector('.ribbon');
  if (!hall || !svg) return;

  let clipRect = null;
  let lastTip = -1;

  const custodyOf = (node) => {
    const host = node.closest('[data-custody]');
    return host ? host.getAttribute('data-custody') : 'solid';
  };

  function knotPoints() {
    const base = hall.getBoundingClientRect();
    // The ribbon enters at the top of the left margin and runs down past the introduction.
    const way = document.querySelector('[data-knot="way"]');
    const entryX = way ? way.getBoundingClientRect().left - base.left : 18;
    const points = [{ x: entryX, y: 0, custody: 'solid' }];
    document.querySelectorAll('[data-knot]').forEach((node) => {
      const r = node.getBoundingClientRect();
      points.push({ x: r.left - base.left, y: r.top - base.top + r.height / 2, custody: custodyOf(node) });
    });
    return points;
  }

  /** The centre line between two knots, with a loop at the destination when a number there was corrected. */
  function centreLine(a, b) {
    const dy = Math.max(60, (b.y - a.y) * 0.5);
    let d = `M${a.x} ${a.y} C${a.x} ${a.y + dy} ${b.x} ${b.y - dy} ${b.x} ${b.y}`;
    if (b.custody === 'loop') d += ` a${LOOP_R} ${LOOP_R} 0 1 0 ${LOOP_R * 2} 0 a${LOOP_R} ${LOOP_R} 0 1 0 ${-LOOP_R * 2} 0`;
    return d;
  }

  function el(name, attrs, parent) {
    const node = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    if (parent) parent.appendChild(node);
    return node;
  }

  const fmt = (n) => n.toFixed(1);
  const pointList = (list) => list.map((p) => `${fmt(p[0])},${fmt(p[1])}`).join(' ');

  /** Sample a path into points with unit normals. */
  function sample(d, measure) {
    measure.setAttribute('d', d);
    const len = measure.getTotalLength();
    const raw = [];
    for (let s = 0; s < len; s += STEP) raw.push(measure.getPointAtLength(s));
    raw.push(measure.getPointAtLength(len));
    return raw.map((p, i) => {
      const a = raw[Math.max(0, i - 1)];
      const b = raw[Math.min(raw.length - 1, i + 1)];
      const m = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      return { x: p.x, y: p.y, nx: -(b.y - a.y) / m, ny: (b.x - a.x) / m };
    });
  }

  /**
   * Turn a centre line into silk: the band narrows to an edge at every twist,
   * then shows its darker back until the next one. The phase carries across
   * knots so the ribbon reads as one continuous piece.
   */
  function silk(points, phase0, group) {
    let run = null;
    const flush = () => {
      if (!run || run.left.length < 2) return;
      el('polygon', { points: pointList(run.left.concat([...run.right].reverse())), class: run.face ? 'face' : 'back' }, group);
      if (run.sheen.length > 1) el('polyline', { points: pointList(run.sheen), class: 'sheen' }, group);
    };
    points.forEach((p, i) => {
      const c = Math.cos((Math.PI * (phase0 + i * STEP)) / TWIST);
      const face = c >= 0;
      const half = Math.max(MIN_HALF, (WIDTH / 2) * Math.abs(c));
      const left = [p.x + p.nx * half, p.y + p.ny * half];
      const right = [p.x - p.nx * half, p.y - p.ny * half];
      if (!run || run.face !== face) {
        const carry = run ? [run.left[run.left.length - 1], run.right[run.right.length - 1]] : null;
        flush();
        run = { face, left: carry ? [carry[0]] : [], right: carry ? [carry[1]] : [], sheen: [] };
      }
      run.left.push(left);
      run.right.push(right);
      if (face && half > 3) run.sheen.push([p.x + p.nx * half * 0.42, p.y + p.ny * half * 0.42]);
    });
    flush();
    return phase0 + points.length * STEP;
  }

  function build() {
    svg.replaceChildren();
    const defs = el('defs', {}, svg);
    const brass = el('radialGradient', { id: 'brass', cx: '35%', cy: '30%', r: '70%' }, defs);
    el('stop', { offset: '0', 'stop-color': '#f3dc9a' }, brass);
    el('stop', { offset: '0.55', 'stop-color': '#c9a14a' }, brass);
    el('stop', { offset: '1', 'stop-color': '#6b5220' }, brass);
    const clip = el('clipPath', { id: 'ribbon-reveal' }, defs);
    const width = hall.getBoundingClientRect().width;
    clipRect = el('rect', { x: -60, y: -60, width: width + 120, height: 0 }, clip);
    const group = el('g', { 'clip-path': 'url(#ribbon-reveal)' }, svg);
    const measure = el('path', { d: 'M0 0', fill: 'none' }, defs);

    const pts = knotPoints();
    let phase = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = centreLine(pts[i - 1], pts[i]);
      if (pts[i].custody === 'gap') {
        // Private repositories: a loose grey thread instead of the ribbon.
        el('path', { d, class: 'thread' }, group);
        measure.setAttribute('d', d);
        phase += measure.getTotalLength();
      } else {
        phase = silk(sample(d, measure), phase, group);
      }
      if (i < pts.length - 1) el('circle', { cx: fmt(pts[i].x), cy: fmt(pts[i].y), r: 5, class: 'pin' }, group);
    }
    lastTip = -1;
    render();
  }

  /** Reveal by moving one clip edge: a single attribute per frame, nothing else repaints. */
  function render() {
    if (!clipRect) return;
    const top = hall.getBoundingClientRect().top;
    const tip = reduceMotion ? 1e6 : Math.max(0, window.innerHeight * DRAW_LINE - top + 60);
    const rounded = Math.round(tip);
    if (rounded === lastTip) return;
    lastTip = rounded;
    clipRect.setAttribute('height', String(rounded));
  }

  function initStamps() {
    const targets = document.querySelectorAll('.exhibit, .item');
    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach((t) => t.classList.add('is-stamped'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-stamped');
        io.unobserve(e.target);
      });
    }, { threshold: 0.45 });
    targets.forEach((t) => io.observe(t));
  }

  /** Each plate shows its ink diagram; the toggle swaps in the real photograph. */
  function initPlates() {
    document.querySelectorAll('.view-toggle').forEach((btn) => {
      const plate = btn.closest('.plate');
      if (!plate) return;
      btn.addEventListener('click', () => {
        const on = !plate.classList.contains('is-alt');
        plate.classList.toggle('is-alt', on);
        plate.classList.remove('is-switching');
        void plate.offsetWidth; // restart the fade on every switch
        if (!reduceMotion) plate.classList.add('is-switching');
        btn.setAttribute('aria-pressed', String(on));
        btn.textContent = on ? btn.dataset.hide : btn.dataset.show;
      });
    });
  }

  function startClock(node) {
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', hour: '2-digit', minute: '2-digit', hour12: false });
    const iso = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    const tick = () => {
      const now = new Date();
      node.textContent = `${time.format(now)} in Baghdad`;
      node.setAttribute('datetime', `${iso.format(now).replace(' ', 'T')}+03:00`);
    };
    tick();
    setInterval(tick, 15000);
  }

  function init() {
    if (!reduceMotion && typeof window.Lenis === 'function') {
      const lenis = new window.Lenis({ autoRaf: true, lerp: 0.085, anchors: { offset: -80 } });
      lenis.on('scroll', render);
    } else {
      window.addEventListener('scroll', render, { passive: true });
    }
    window.addEventListener('resize', render, { passive: true });

    let pending = 0;
    const rebuildSoon = () => { clearTimeout(pending); pending = setTimeout(build, 140); };
    if ('ResizeObserver' in window) new ResizeObserver(rebuildSoon).observe(hall);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(build);
    build();

    initStamps();
    initPlates();
    document.querySelectorAll('[data-clock]').forEach(startClock);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
