/* Sectional Brain Atlas · slide selector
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
      <span class="slide-num">${pad(i + 1)}/${pad(n)}</span>
    </figure>`).join('');
  const slides = [...stage.querySelectorAll('.slide')];

  // Per-slice image scale (cfg.imageScale[i], default 1) for source images taken at a different
  // magnification. Applied to the photo, its region overlays and the fallback drawing.
  const imgScale = i => (cfg.imageScale && cfg.imageScale[i]) || 1;
  slides.forEach((s, i) => { if (imgScale(i) !== 1) s.style.setProperty('--img-scale', imgScale(i)); });

  /* ---------- "Go to" box (bottom right of the stage): type a slice number, press Enter ---------- */
  {
    const form = document.createElement('form');
    form.className = 'slide-goto';
    form.noValidate = true;
    const inputId = `${stage.id}-goto`;
    form.innerHTML = `<label for="${inputId}">Go to</label>` +
      `<input id="${inputId}" type="number" inputmode="numeric" min="1" max="${n}" step="1" placeholder="1–${n}" autocomplete="off">` +
      `<button type="submit" aria-label="Go to slice">↵</button>`;
    stage.appendChild(form);
    const input = form.querySelector('input');
    form.addEventListener('pointerdown', e => e.stopPropagation());   // don't start a drag on the stage
    form.addEventListener('submit', e => {
      e.preventDefault();
      const v = parseInt(input.value, 10);
      if (!Number.isFinite(v)) {
        form.classList.remove('invalid'); void form.offsetWidth; form.classList.add('invalid');
        return;
      }
      const i = Math.max(1, Math.min(n, v)) - 1;
      input.value = String(i + 1);
      (isOpen ? directJump : go)(i);
    });
    input.addEventListener('input', () => form.classList.remove('invalid'));
  }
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

  /* ---------- Stack layout ("whole brain"): all slices piled, the current one pulled out ----------
     cfg.layout = 'stack'; cfg.stack = 'angled' (coronal, receding front -> back)
                                     | 'tilt'   (horizontal, tilted plates, top -> bottom) */
  const isStack = cfg.layout === 'stack';
  let zones = null;
  if (isStack) stage.classList.add('is-stack', `stack-${cfg.stack || 'angled'}`);

  /* ---------- Open layout ("whole brain opens at the current slice") ----------
     cfg.layout = 'open'; cfg.stack = 'row' (coronal: brain runs left -> right, parts sideways)
                                    | 'tilt' (horizontal: brain runs top -> bottom, parts vertically)
     The current slice stays at the centre of the stage. The rest of the brain is a compact, tilted,
     slightly desaturated stack that slides past it; the slices just before/after are one-third tilted. */
  const isOpen = cfg.layout === 'open';
  const openAxis = cfg.stack === 'tilt' ? 'y' : 'x';
  if (isOpen) stage.classList.add('is-open', `open-${openAxis}`);
  let openAmt = 1;           // 0 = brain closed, 1 = fully opened at the current slice
  let jumpState = null;      // click-to-jump: one smooth glide from the current slice to the clicked one

  const OPEN = {
    tilt: openAxis === 'x' ? 16 : 40,   // degrees, rest of the brain (horizontal was 58)
    sStack: 0.55,                        // scale of the rest of the brain
    sNear: 0.7,                          // scale of the slices just before/after
    satStack: 0.8, satNear: 0.9,         // colour saturation
    nearToStack: 0.1                     // gap between a neighbour and the stack (fraction of the opening)
  };

  function measureOpen() {
    // the current slice is sized to about 40% of the stage along the brain's axis
    if (openAxis === 'x') {
      const w = Math.min(stageW * 0.4, stageH * 0.86 * aspect);
      box = { w, h: w / aspect };
    } else {
      const h = Math.min(stageH * 0.4, stageW * 0.7 / aspect);
      box = { w: h * aspect, h };
    }
  }

  const smooth01 = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  function paintOpen() {
    const len = openAxis === 'x' ? box.w : box.h;
    const rad = Math.PI / 180;
    const cosStack = Math.cos(OPEN.tilt * rad), cosNear = Math.cos(OPEN.tilt / 3 * rad);
    const spBase = len * OPEN.sStack * 0.075;                 // normal (uncompressed) spacing in the brain
    // The opening: wide enough that the slices either side never overlap the current slice
    // (half of the current + half of a tilted neighbour + a few px). Because nothing covers the
    // current slice, plain 1-first layering can be used everywhere.
    const C = (len * (0.5 + 0.5 * OPEN.sNear * cosNear) + 10) * openAmt;
    const B2 = OPEN.nearToStack;
    const bump = new Array(n - 1), fL = new Array(n - 1);
    let sumL = 0, sumR = 0;
    for (let k = 0; k < n - 1; k++) {
      const dg = Math.abs(k + 0.5 - current);
      bump[k] = dg <= 0.5 ? 1 : dg < 1.5 ? lerp(1, B2, dg - 0.5) : dg < 2.5 ? B2 * (2.5 - dg) : 0;
      fL[k] = Math.max(0, Math.min(1, current - k));      // share of this gap on the "before" side
      sumL += bump[k] * fL[k];
      sumR += bump[k] * (1 - fL[k]);
    }
    // Squeeze each side's stack so the first and last slices stay inside the stage
    const half = (openAxis === 'x' ? stageW : stageH) / 2;
    const reach = half - (len * OPEN.sStack * cosStack) / 2 - 6;   // room from the centre to the edge
    const cntL = current, cntR = n - 1 - current;
    const spL = cntL > 0.001 ? Math.max(0, Math.min(spBase, (reach - C * sumL) / cntL)) : spBase;
    const spR = cntR > 0.001 ? Math.max(0, Math.min(spBase, (reach - C * sumR) / cntR)) : spBase;
    // positions along the brain
    const pos = new Array(n);
    pos[0] = 0;
    for (let k = 0; k < n - 1; k++) {
      pos[k + 1] = pos[k] + spL * fL[k] + spR * (1 - fL[k]) + C * bump[k];
    }
    const lo = Math.max(0, Math.min(n - 1, Math.floor(current)));
    const hi = Math.min(n - 1, lo + 1);
    const focus = pos[lo] + (pos[hi] - pos[lo]) * (current - lo);
    const cx = stageW / 2, cy = stageH / 2;
    const persp = Math.round(box.w * 2.6);

    for (let i = 0; i < n; i++) {
      const s = slides[i];
      const d = i - current, ad = Math.abs(d);
      let sc = ad <= 1 ? lerp(1, OPEN.sNear, ad) : ad < 2 ? lerp(OPEN.sNear, OPEN.sStack, ad - 1) : OPEN.sStack;
      let rot = ad <= 1 ? (OPEN.tilt / 3) * ad : ad < 2 ? lerp(OPEN.tilt / 3, OPEN.tilt, ad - 1) : OPEN.tilt;
      let sat = ad <= 1 ? lerp(1, OPEN.satNear, ad) : ad < 2 ? lerp(OPEN.satNear, OPEN.satStack, ad - 1) : OPEN.satStack;
      // closed brain = every slice like the rest of the stack
      sc = lerp(OPEN.sStack, sc, openAmt);
      rot = lerp(OPEN.tilt, rot, openAmt);
      sat = lerp(OPEN.satStack, sat, openAmt);
      const sign = d < 0 ? 1 : -1;      // the two halves lean away from the opening, like a book
      const p = pos[i] - focus;
      const x = openAxis === 'x' ? cx + p : cx;
      const y = openAxis === 'x' ? cy : cy + p;
      const off = openAxis === 'x' ? (x < -len || x > stageW + len) : (y < -len || y > stageH + len);
      if (off) { if (!s._hidden) { s.style.visibility = 'hidden'; s._hidden = true; } continue; }
      if (s._hidden) { s.style.visibility = ''; s._hidden = false; }
      ensureImage(i);
      s.style.transform = `translate3d(${(x - box.w / 2).toFixed(1)}px,${(y - box.h / 2).toFixed(1)}px,0) scale(${sc.toFixed(4)})` +
        (rot > 0.05 ? ` perspective(${persp}px) rotate${openAxis === 'x' ? 'Y' : 'X'}(${(sign * rot).toFixed(2)}deg)` : '');
      s.style.filter = sat < 0.999 ? `saturate(${sat.toFixed(3)})` : '';
      s.style.opacity = '1';
      // layering follows the brain from slice 1: slice 1 on top, then 2, 3 … everywhere.
      // A slice leaving the centre therefore slides under the one before it (n-1 under n-2).
      s.style.zIndex = String(n - i);
      s.classList.toggle('near', ad < 1.5);
      s.classList.toggle('is-current', ad < 0.5 && openAmt > 0.6);
    }
  }

  // Click a slice in the brain: the brain glides straight from the current slice to the clicked one
  // in one eased movement (the opening stays open). The page scroll is moved to the new slice at the
  // start, so the scroll position and the picture agree when the glide ends.
  const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function directJump(i) {
    i = Math.max(0, Math.min(n - 1, i));
    if (i === active && !jumpState && Math.abs(current - i) < 0.001) return;
    const from = current;
    const dist = Math.abs(i - from);
    const dur = reduceMotion ? 1 : Math.min(900, 380 + 55 * dist);
    requested = { i, t: performance.now() };
    jumpState = { from, to: i, t0: performance.now(), dur };
    target = i;
    if (pinned) {
      goal = { i, t: performance.now() };
      jumpTo(wrapTop() - PIN_TOP + i * step);
    }
    kick();
  }

  function stepJump(t) {
    const e = Math.min(1, (t - jumpState.t0) / jumpState.dur);
    current = jumpState.from + (jumpState.to - jumpState.from) * easeInOutCubic(e);
    if (e >= 1) { current = target = jumpState.to; jumpState = null; }
  }

  function measureStack() {
    const wide = stageW >= stageH * 1.05;
    const split = cfg.stackSplit || 0.46;
    const stackZ = wide ? { x: 0, y: 0, w: stageW * split, h: stageH } : { x: 0, y: 0, w: stageW, h: stageH * 0.42 };
    const slotZ = wide ? { x: stageW * split, y: 0, w: stageW * (1 - split), h: stageH }
                       : { x: 0, y: stageH * 0.42, w: stageW, h: stageH * 0.58 };
    const w = Math.min(slotZ.w * 0.94, slotZ.h * 0.88 * aspect);
    box = { w, h: w / aspect };
    zones = { wide, stackZ, slotZ, slot: { x: slotZ.x + slotZ.w / 2, y: slotZ.y + slotZ.h / 2 } };
  }

  // Where slice i rests inside the pile
  function stackPose(i) {
    const t = n > 1 ? i / (n - 1) : 0;
    const Z = zones.stackZ;
    if (cfg.stack === 'tilt') {
      const s = Math.min(Z.w * 0.86 / box.w, Z.h * (zones.wide ? 0.62 : 0.9) / box.h);
      const top = Z.y + Z.h * (zones.wide ? 0.32 : 0.3), bottom = Z.y + Z.h * (zones.wide ? 0.80 : 0.78);
      return { x: Z.x + Z.w * 0.5, y: top + t * (bottom - top), s, rot: 62 };
    }
    const s0 = Math.min(Z.w * 0.6 / box.w, Z.h * 0.56 / box.h);
    return { x: Z.x + Z.w * (0.36 + 0.30 * t), y: Z.y + Z.h * (0.64 - 0.30 * t), s: s0 * (1 - 0.18 * t), rot: 0 };
  }

  const smooth = t => t * t * (3 - 2 * t);

  function paintStack() {
    const pullDist = zones.wide ? zones.stackZ.w * 0.42 : zones.stackZ.h * 0.38;
    for (let i = 0; i < n; i++) {
      const s = slides[i];
      const ad = Math.abs(i - current);
      const grow = ad < 1 ? smooth(1 - ad) : 0;          // 1 = sitting in the enlarged slot
      const pull = ad <= 1 ? 1 : ad < 2 ? smooth(2 - ad) : 0;   // neighbours stay partly pulled out
      const b = stackPose(i);
      let x = b.x + (zones.wide ? pull * pullDist : 0);
      let y = b.y + (zones.wide ? 0 : pull * pullDist);
      x += (zones.slot.x - x) * grow;
      y += (zones.slot.y - y) * grow;
      const sc = b.s + (1 - b.s) * grow;
      const rot = b.rot * (1 - grow);
      s.style.transform = `translate3d(${(x - box.w / 2).toFixed(1)}px,${(y - box.h / 2).toFixed(1)}px,0) scale(${sc.toFixed(4)})` +
        (rot > 0.05 ? ` perspective(${Math.round(box.w * 2.2)}px) rotateX(${rot.toFixed(2)}deg)` : '');
      s.style.opacity = '1';
      s.style.zIndex = String(n - i + Math.round(pull * 100) + Math.round(grow * 1000));
      s.classList.toggle('near', ad < 1.5);
      s.classList.toggle('is-current', ad < 0.5);
      if (s._hidden) { s.style.visibility = ''; s._hidden = false; }
      ensureImage(i);
    }
  }

  function measure() {
    stageW = stage.clientWidth;
    stageH = stage.clientHeight;
    if (isOpen) {
      measureOpen();
    } else if (isStack) {
      measureStack();
    } else if (axis === 'x') {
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
      step = Math.round(Math.min(Math.max(window.innerHeight * 0.45, 300), 520) * (cfg.stepScale || 1));
      wrap.style.height = `${window.innerHeight - PIN_TOP * 2 + (n - 1) * step}px`;
      if (hint) { hint.textContent = cfg.pinnedHint || 'Scroll to select a slide'; hint.classList.remove('sideways'); }
    } else {
      wrap.style.height = '';
      if (hint) {
        hint.textContent = axis === 'x' ? 'Swipe or drag sideways' : 'Swipe up or down on the slices';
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
    let u = Math.max(0, Math.min(1, p)) * (n - 1);
    if (cfg.hold) {
      // sticky steps: ~65% of each step holds the slice still, ~35% moves to the next one
      const k = Math.floor(u), f = u - k;
      const HOLD = cfg.hold / 2;           // half of the hold on each side of a slice
      u = k + smooth01((f - HOLD) / (1 - cfg.hold));
    }
    target = Math.min(n - 1, u);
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
    if (isStack || isOpen) {
      if (isOpen) paintOpen(); else paintStack();
      panel.setProgress(n > 1 ? current / (n - 1) : 1);
      if (cfg.onFrame) cfg.onFrame(current);
      const idx = Math.max(0, Math.min(n - 1, Math.round(current)));
      if (idx !== active) setActive(idx);
      return;
    }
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
    if (jumpState) {
      stepJump(t);
      paint();
      requestAnimationFrame(frame);
      return;
    }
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

  ticks.forEach(b => b.addEventListener('click', () => (isOpen ? directJump : go)(+b.dataset.i)));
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
    if (i !== active) (isOpen ? directJump : go)(i);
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
      const f = imgScale(i);   // the image is shrunk around the slide centre, so boxes and labels move with it
      const toSlide = b => b && b.w > 0 && b.h > 0 && {
        x0: 0.5 + (b.x - 0.5) * f, y0: 0.5 + (b.y - 0.5) * f,
        x1: 0.5 + (b.x + b.w - 0.5) * f, y1: 0.5 + (b.y + b.h - 0.5) * f
      };
      const boxes = entries.filter(e => !e.labelOnly).map(e => toSlide(e.box)).filter(Boolean);   // every highlighted area on this slide
      const labels = [];
      entries.forEach(e => {
        if (e.labelOnly) { addLabel(e, e.label, ''); return; }
        const o = document.createElement('img');
        o.className = 'ovl';
        o.alt = '';
        o.draggable = false;
        o.decoding = 'async';
        o.src = sel.base + e.src;
        if (e.filter) o.style.filter = e.filter;   // recolours the teal overlay (per structure)
        // what this overlay shows, for the enlarged view's legend (zoom.js)
        o.dataset.region = e.region || sel.name || '';
        if (e.part) o.dataset.part = e.part;
        if (e.color) o.dataset.color = e.color;
        s.insertBefore(o, s.querySelector('.slide-fallback'));
        requestAnimationFrame(() => o.classList.add('on'));
        // sub-part name ("Head", "Body" …) placed on top of where that part is painted;
        // for a region that has parts, an unnamed overlay is labelled with the region name
        // (an overlay can also carry its own label, e.g. when a whole category is selected)
        const text = e.label !== undefined ? e.label : (e.part || (sel.hasParts ? sel.name : ''));
        addLabel(e, text, e.labelKind === 'part' ? ' is-part' : '');
      });
      // a label on top of a painted area; the same text for the same structure only once per slide
      function addLabel(e, text, extraClass) {
        const key = (e.region || '') + '|' + text;
        if (text && !seen.has(key)) {
          seen.add(key);
          const l = document.createElement('span');
          l.className = 'part-label' + extraClass;
          l.textContent = text;
          const bx = e.box || { x: 0.35, y: 0.06, w: 0.3, h: 0 };
          l.style.left = `${(50 + ((bx.x + bx.w / 2) * 100 - 50) * f).toFixed(2)}%`;
          l.style.top = `${(50 + (bx.y * 100 - 50) * f).toFixed(2)}%`;
          if (e.color) { l.style.borderColor = e.color; l.style.color = e.color; }
          s.appendChild(l);
          if (toSlide(e.box)) labels.push({ l, box: toSlide(e.box) });
        }
      }
      // once laid out, move each label next to its structure where it covers no highlighted area
      // and clear of the labels placed before it
      if (labels.length) requestAnimationFrame(() => clearOfHighlights(s, labels, boxes));
    });
  }

  /* A label is drawn with its bottom-centre at (left, top) (CSS: translate(-50%, -100% - 6px)).
     Try above, below, left of and right of the label's own structure, a little further out each
     round; take the first spot that covers no highlighted box and no label already placed and stays
     on the slide, else the one covering the least. Sizes are measured as fractions of the slide, so the scale does not matter. */
  function clearOfHighlights(s, labels, boxes) {
    const sr = s.getBoundingClientRect();
    if (!sr.width || !sr.height) return;
    const gy = 6 / s.offsetHeight, gx = 6 / s.offsetWidth;
    const area = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) *
                           Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const placed = [];   // labels already moved, so later ones keep clear of them
    labels.forEach(({ l, box: B }) => {
      const r = l.getBoundingClientRect();
      const w = r.width / sr.width, h = r.height / sr.height;
      if (!w || !h) return;
      const cx = (B.x0 + B.x1) / 2, cy = (B.y0 + B.y1) / 2;
      const rect = (L, T) => ({ x0: L - w / 2, x1: L + w / 2, y0: T - gy - h, y1: T - gy, L, T });
      const tries = [];
      for (let k = 0; k < 4; k++) {
        const d = k * 0.04;                                       // step further out each round
        tries.push(rect(cx, B.y0 - d));                                     // above
        tries.push(rect(cx, B.y1 + gy + h + gy + d));                       // below
        tries.push(rect(B.x0 - gx - w / 2 - d, cy + h / 2 + gy));           // left
        tries.push(rect(B.x1 + gx + w / 2 + d, cy + h / 2 + gy));           // right
      }
      let best = null, bestCost = Infinity;
      for (const t of tries) {
        if (t.x0 < 0 || t.x1 > 1 || t.y0 < 0 || t.y1 > 1) continue;
        const cost = boxes.reduce((sum, b) => sum + area(t, b), 0) + placed.reduce((sum, b) => sum + 4 * area(t, b), 0);
        if (cost < bestCost) { best = t; bestCost = cost; }
        if (cost === 0) break;
      }
      if (!best) return;
      placed.push(best);
      l.style.left = `${(best.L * 100).toFixed(2)}%`;
      l.style.top = `${(best.T * 100).toFixed(2)}%`;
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
