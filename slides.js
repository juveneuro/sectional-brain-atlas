/* NeuroPathways Lab · slide selector
   A flat row (axis "x") or column (axis "y") of section images. Scrolling selects one slide at a
   time: the selected slide grows to full size while the others shrink and fade with distance.

   Desktop: the shell pins to the viewport and page scroll drives the selection (eased each frame,
            soft-snapping to the nearest slide when scrolling stops).
   Small screens: swipe / drag on the stage, plus ticks, buttons and arrow keys.

   Usage: window.initSlideScroller({ count, images, titles, captions, aspect, fallbackSvg,
                                      axis: () => 'x' | 'y', onFrame(current), onActive(i) }) */
window.initSlideScroller = function initSlideScroller(cfg) {
  const pad = n => String(n).padStart(2, '0');
  const $ = id => document.getElementById(id);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const n = cfg.count;
  const aspect = cfg.aspect || 4 / 3;         // image width / height
  const shell = document.querySelector('.scroll-shell');
  const stage = $('stage');
  const hint = document.querySelector('.scroll-hint');
  const ticksEl = $('ticks');

  /* ---------- Build slides ---------- */

  stage.innerHTML = Array.from({ length: n }, (_, i) => `
    <figure class="slide" data-i="${i}" aria-label="${cfg.titles[i]}">
      <img alt="${cfg.titles[i]}" decoding="async" draggable="false">
      <div class="slide-fallback">${cfg.fallbackSvg || ''}</div>
      <span class="slide-num">${pad(i + 1)}</span>
    </figure>`).join('');
  const slides = [...stage.querySelectorAll('.slide')];
  const imgs = slides.map(s => s.querySelector('img'));

  /* ---------- Orientation thumbnail (where this slice sits in the whole brain) ---------- */

  let orient = null;
  if (cfg.thumbs) {
    const host = cfg.orientHost || (() => {
      const el = document.createElement('div');
      el.className = 'orient orient-inset';
      stage.appendChild(el);
      return el;
    })();
    host.classList.add('orient');
    host.innerHTML = '<img alt="" aria-hidden="true"><img alt="" aria-hidden="true"><span class="orient-label">Orientation</span>';
    const layers = [...host.querySelectorAll('img')];
    let front = 0, shown = -1;
    cfg.thumbs.forEach(src => { const p = new Image(); p.src = src; });   // small files: preload all
    orient = i => {
      if (i === shown) return;
      shown = i;
      const back = 1 - front;
      layers[back].src = cfg.thumbs[i];
      layers[back].alt = `Orientation of slice ${i + 1} in the whole brain`;
      layers[back].classList.add('show');
      layers[front].classList.remove('show');
      front = back;
    };
  }

  function ensureImage(i) {
    const img = imgs[i];
    if (img.dataset.req) return;
    img.dataset.req = '1';
    if (!cfg.images[i]) { slides[i].classList.add('failed'); return; }
    img.onload = () => img.classList.add('ready');
    img.onerror = () => slides[i].classList.add('failed');
    img.src = cfg.images[i];
  }

  ticksEl.innerHTML = cfg.titles.map((t, i) => `<button type="button" data-i="${i}" aria-label="Go to ${t}"></button>`).join('');
  const ticks = [...ticksEl.querySelectorAll('button')];

  const panel = window.createInfoPanel({ total: n, onPrev: () => nudge(-1), onNext: () => nudge(1) });

  /* ---------- State ---------- */

  const wrap = document.createElement('div');
  wrap.className = 'pin-wrap';
  shell.parentNode.insertBefore(wrap, shell);
  wrap.appendChild(shell);

  const PIN_TOP = 16;
  let enabled = true;
  let pinned = false;
  let axis = 'x';
  let step = 400;            // px of page scroll per slide (pinned)
  let current = 0;           // eased position in slide units
  let target = 0;            // requested position in slide units
  let active = -1;
  let running = false;
  let lastT = performance.now();
  let snapTimer = 0;
  let box = { w: 0, h: 0 }; // full-size slide box
  let stageW = 0, stageH = 0;

  const S1 = 0.5;            // scale of the direct neighbours
  const S2 = 0.32;           // scale far away
  const GAP = 0;             // images carry their own transparent margin

  const wrapTop = () => wrap.getBoundingClientRect().top + window.scrollY;
  const jumpTo = y => window.scrollTo({ top: y, behavior: 'instant' });

  function measure() {
    stageW = stage.clientWidth;
    stageH = stage.clientHeight;
    if (axis === 'x') {
      // as large as possible while leaving room for neighbours on both sides
      let w = Math.min(stageW * 0.6, (stageH * 0.9) * aspect);
      box = { w, h: w / aspect };
    } else {
      let h = Math.min(stageH * 0.56, (stageW * 0.92) / aspect);
      box = { w: h * aspect, h };
    }
    slides.forEach(s => {
      s.style.width = `${box.w}px`;
      s.style.height = `${box.h}px`;
    });
  }

  function layout(restore) {
    axis = cfg.axis ? cfg.axis() : 'x';
    stage.classList.toggle('axis-y', axis === 'y');
    pinned = enabled && window.innerWidth > 1000 && window.innerHeight >= 620 && !reduceMotion;
    document.body.classList.toggle('is-pinned', pinned);
    if (pinned) {
      step = Math.round(Math.min(Math.max(window.innerHeight * 0.45, 300), 520));
      wrap.style.height = `${window.innerHeight - PIN_TOP * 2 + (n - 1) * step}px`;
      if (hint) { hint.textContent = cfg.pinnedHint || 'Scroll to select a slide'; hint.classList.remove('sideways'); }
    } else {
      wrap.style.height = '';
      if (hint) {
        hint.textContent = axis === 'x' ? 'Swipe or drag sideways' : 'Drag to select a slide';
        hint.classList.toggle('sideways', axis === 'x');
      }
    }
    measure();
    if (restore && pinned) {
      const start = wrapTop() - PIN_TOP;
      if (window.scrollY >= start && window.scrollY <= start + (n - 1) * step) {
        jumpTo(start + Math.round(current) * step);
      }
    }
    readTarget();
    current = target;
    paint();
  }

  function readTarget() {
    if (!pinned) return;     // unpinned: target is set directly by drag / buttons
    const p = (window.scrollY - (wrapTop() - PIN_TOP)) / ((n - 1) * step || 1);
    target = Math.max(0, Math.min(1, p)) * (n - 1);
  }

  /* ---------- Render ---------- */

  function scaleAt(ad) {
    return ad <= 1 ? 1 - (1 - S1) * ad : S1 - (S1 - S2) * Math.min(ad - 1, 3) / 3;
  }
  function opacityAt(ad) {
    return ad <= 1 ? 1 - 0.45 * ad : 0.55 - 0.4 * Math.min(ad - 1, 3) / 3;
  }

  function paint() {
    if (!stageW) return;
    const len = axis === 'x' ? box.w : box.h;
    // centres along the axis, laid out so the visible gap between neighbours stays constant
    const centres = new Array(n);
    const scales = new Array(n);
    let pos = 0;
    for (let i = 0; i < n; i++) {
      scales[i] = scaleAt(Math.abs(i - current));
      const size = len * scales[i];
      if (i === 0) pos = size / 2;
      else pos += (len * scales[i - 1]) / 2 + GAP + size / 2;
      centres[i] = pos;
    }
    const lo = Math.max(0, Math.min(n - 1, Math.floor(current)));
    const hi = Math.min(n - 1, lo + 1);
    const f = current - lo;
    const focus = centres[lo] + (centres[hi] - centres[lo]) * f;
    const mid = (axis === 'x' ? stageW : stageH) / 2;
    const cross = axis === 'x' ? (stageH - box.h) / 2 : (stageW - box.w) / 2;

    for (let i = 0; i < n; i++) {
      const ad = Math.abs(i - current);
      const c = centres[i] - focus + mid;
      const s = slides[i];
      const visible = c > -len && c < (axis === 'x' ? stageW : stageH) + len;
      if (!visible) {
        if (!s._hidden) { s.style.visibility = 'hidden'; s._hidden = true; }
        continue;
      }
      if (s._hidden) { s.style.visibility = ''; s._hidden = false; }
      if (ad < 6) ensureImage(i);
      const x = axis === 'x' ? c - box.w / 2 : cross;
      const y = axis === 'x' ? cross : c - box.h / 2;
      s.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${scales[i].toFixed(4)})`;
      s.style.opacity = opacityAt(ad).toFixed(3);
      s.style.zIndex = String(100 - Math.round(ad * 10));
    }

    panel.setProgress(n > 1 ? current / (n - 1) : 1);
    if (cfg.onFrame) cfg.onFrame(current);
    const idx = Math.max(0, Math.min(n - 1, Math.round(current)));
    if (idx !== active) setActive(idx);
  }

  function frame(t) {
    const dt = Math.min(64, t - lastT);
    lastT = t;
    readTarget();
    if (reduceMotion) current = target;
    else current += (target - current) * (1 - Math.pow(1 - 0.12, dt / 16.67));
    if (Math.abs(target - current) < 0.0005) current = target;
    paint();
    if (current !== target) requestAnimationFrame(frame);
    else running = false;
  }

  function kick() {
    if (running || !enabled) return;
    running = true;
    lastT = performance.now();
    requestAnimationFrame(frame);
  }

  function setActive(i) {
    active = i;
    slides.forEach((s, j) => s.classList.toggle('active', j === i));
    ticks.forEach((b, j) => { b.classList.toggle('active', j === i); b.classList.toggle('done', j < i); });
    ['trackPrev'].forEach(id => { if ($(id)) $(id).disabled = i === 0; });
    ['trackNext'].forEach(id => { if ($(id)) $(id).disabled = i === n - 1; });
    panel.setIndex(i);
    if (!panelLocked) {
      panel.setText(cfg.titles[i], cfg.captions ? cfg.captions[i] : '');
      panel.showImage(cfg.images[i]);
    }
    if (orient) orient(i);
    if (cfg.onActive) cfg.onActive(i);
  }

  /* ---------- Navigation ---------- */

  // prev / next build on the last requested slide, so quick repeated taps keep advancing
  let requested = { i: 0, t: 0 };
  function nudge(dir) {
    const base = performance.now() - requested.t < 700 ? requested.i : active;
    go(base + dir);
  }

  function go(i) {
    i = Math.max(0, Math.min(n - 1, i));
    requested = { i, t: performance.now() };
    if (pinned) {
      goal = { i, t: performance.now() };
      window.scrollTo({ top: wrapTop() - PIN_TOP + i * step, behavior: reduceMotion ? 'auto' : 'smooth' });
    } else {
      target = i;
      kick();
    }
  }
  let goal = null;   // a programmatic smooth scroll in flight; the soft snap must not interrupt it

  function scheduleSnap() {
    clearTimeout(snapTimer);
    if (!pinned || reduceMotion) return;
    snapTimer = setTimeout(() => {
      const p = (window.scrollY - (wrapTop() - PIN_TOP)) / step;
      if (goal) {
        if (Math.abs(p - goal.i) > 0.02 && performance.now() - goal.t < 2000) { scheduleSnap(); return; }
        goal = null;
      }
      if (p <= 0.02 || p >= n - 1.02) return;
      const nearest = Math.round(p);
      if (Math.abs(p - nearest) * step > 2) go(nearest);
    }, 170);
  }

  window.addEventListener('scroll', () => { if (pinned) { kick(); scheduleSnap(); } }, { passive: true });

  ticks.forEach(b => b.addEventListener('click', () => go(+b.dataset.i)));
  if ($('trackPrev')) $('trackPrev').addEventListener('click', () => nudge(-1));
  if ($('trackNext')) $('trackNext').addEventListener('click', () => nudge(1));

  // Sideways trackpad swipe over the stage (pinned, row layout)
  stage.addEventListener('wheel', e => {
    if (!pinned || axis !== 'x' || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    jumpTo(window.scrollY + e.deltaX * 1.2);
  }, { passive: false });

  // Drag / swipe
  let drag = null;
  let lastDragEnd = 0;
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0, startTarget: current, startY: window.scrollY, id: e.pointerId, locked: false };
  });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const along = axis === 'x' ? e.clientX - drag.x : e.clientY - drag.y;
    const across = axis === 'x' ? e.clientY - drag.y : e.clientX - drag.x;
    if (!drag.locked) {
      if (Math.abs(along) < 6) return;
      if (Math.abs(across) > Math.abs(along)) { drag = null; return; }   // let the page scroll
      drag.locked = true;
      stage.setPointerCapture(drag.id);
      stage.classList.add('dragging');
    }
    drag.moved = Math.abs(along);
    const perSlide = (axis === 'x' ? box.w : box.h) * 0.6;
    const delta = -along / perSlide;
    if (pinned) jumpTo(drag.startY + delta * step);
    else { target = Math.max(0, Math.min(n - 1, drag.startTarget + delta)); kick(); }
  });
  const endDrag = e => {
    if (!drag) return;
    const d = drag;
    drag = null;
    stage.classList.remove('dragging');
    if (!d.locked) return;
    lastDragEnd = performance.now();
    const along = axis === 'x' ? e.clientX - d.x : e.clientY - d.y;
    const base = Math.round(d.startTarget);
    let dest = Math.round(pinned ? current : target);
    if (dest === base && Math.abs(along) > 40) dest = base + (along < 0 ? 1 : -1);   // a flick still moves one slide
    go(dest);
  };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  // Clicking a slide selects it
  slides.forEach((s, i) => s.addEventListener('click', () => {
    if (performance.now() - lastDragEnd < 300) return;   // ignore the click that ends a drag
    if (i !== active) go(i);
  }));

  document.addEventListener('keydown', e => {
    if (!enabled || e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const r = shell.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    e.preventDefault();
    nudge(e.key === 'ArrowRight' ? 1 : -1);
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (enabled) layout(true); }, 120);
  });
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (enabled) { measure(); paint(); } }).observe(stage);

  /* ---------- Region highlight (overlay on every slide that contains the region) ---------- */

  let panelLocked = false;   // true while a region owns the panel's title / image

  // sel: null, or { base: 'https://…/images/coronal_slices/', slices: { "<i>": [{ part, src, box }] } }
  function setHighlight(sel) {
    stage.classList.toggle('has-selection', !!sel);
    slides.forEach((s, i) => {
      s.querySelectorAll('.ovl, .part-label').forEach(el => el.remove());
      const entries = sel && sel.slices[i];
      s.classList.toggle('has-region', !!entries);
      if (!entries) return;
      const seen = new Set();
      entries.forEach(e => {
        const o = document.createElement('img');
        o.className = 'ovl';
        o.alt = '';
        o.draggable = false;
        o.decoding = 'async';
        o.src = sel.base + e.src;
        s.insertBefore(o, s.querySelector('.slide-fallback'));
        requestAnimationFrame(() => o.classList.add('on'));
        // sub-part name ("Head", "Body" …) placed on top of where that part is painted;
        // for a region that has parts, an unnamed overlay is labelled with the region name
        const text = e.part || (sel.hasParts ? sel.name : '');
        if (text && !seen.has(text)) {
          seen.add(text);
          const l = document.createElement('span');
          l.className = 'part-label';
          l.textContent = text;
          const bx = e.box || { x: 0.35, y: 0.06, w: 0.3, h: 0 };
          l.style.left = `${((bx.x + bx.w / 2) * 100).toFixed(2)}%`;
          l.style.top = `${(bx.y * 100).toFixed(2)}%`;
          s.appendChild(l);
        }
      });
    });
  }

  layout(false);

  return {
    go,
    panel,
    setHighlight,
    setPanelLock(on) { panelLocked = on; },
    refreshPanel() {
      if (active < 0) return;
      panel.setText(cfg.titles[active], cfg.captions ? cfg.captions[active] : '');
      panel.showImage(cfg.images[active]);
    },
    get active() { return active; },
    setEnabled(on) {
      enabled = on;
      if (!on) {
        pinned = false;
        document.body.classList.remove('is-pinned');
        wrap.style.height = '';
      } else {
        active = -1;
        layout(false);
      }
    }
  };
};
