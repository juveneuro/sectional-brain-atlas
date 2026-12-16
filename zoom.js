/* Sectional Brain Atlas · enlarge the current slice
   Mouse: rest the pointer on the current slice for a moment -> it is shown at 2x its size on screen;
          move off the slice to close.
   Touch: press and hold the current slice -> 2x while the finger stays down.
   Highlighted structures come along without their labels; instead a white block under the image names
   every structure (and part) highlighted on that section, in its highlight colour.
   When the enlarged card is larger than the screen it follows the pointer / finger like a magnifier;
   when it fits, it is centred. Esc, the mouse wheel or a click also close it.

   Usage: window.initSlideZoom({ stage: document.getElementById('stage'), factor: 2 }) */
window.initSlideZoom = function initSlideZoom({ stage, factor = 2, hoverDelay = 350, holdDelay = 450 }) {
  if (!stage) return;
  const layer = document.createElement('div');
  layer.className = 'zoom-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = '<div class="zoom-card"><div class="zoom-box"></div><div class="zoom-legend" hidden></div></div>';
  document.body.appendChild(layer);
  const card = layer.firstChild;
  const box = card.querySelector('.zoom-box');
  const legend = card.querySelector('.zoom-legend');
  let timer = 0, shownFor = null, start = null, touchId = null;
  let rect = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // place the card for a pointer at (px, py)
  function place(px, py) {
    if (!rect) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const W = card.offsetWidth, H = card.offsetHeight;
    const fx = Math.min(1, Math.max(0, (px - rect.left) / rect.width));
    const fy = Math.min(1, Math.max(0, (py - rect.top) / rect.height));
    const axis = (size, view, p, f) => size <= view
      ? (view - size) / 2                                          // fits: centre
      : Math.min(0, Math.max(view - size, p - f * size));          // larger: follow, never leave a gap
    card.style.left = `${Math.round(axis(W, vw, px, fx))}px`;
    card.style.top = `${Math.round(axis(H, vh, py, fy))}px`;
  }

  // structures highlighted on this slide: [{ name, color, parts: [] }] in the order they were picked
  function highlighted(slide) {
    const map = new Map();
    slide.querySelectorAll('.ovl.on').forEach(o => {
      const name = o.dataset.region;
      if (!name) return;
      if (!map.has(name)) map.set(name, { name, color: o.dataset.color || '', parts: [] });
      const p = o.dataset.part;
      if (p && !map.get(name).parts.includes(p)) map.get(name).parts.push(p);
    });
    return [...map.values()];
  }

  function show(slide, px, py) {
    const base = slide.querySelector(':scope > img');
    if (!base || !base.getAttribute('src') || slide.classList.contains('failed')) return;
    rect = base.getBoundingClientRect();                        // the slice as shown (includes any scaling)
    if (!rect.width || !rect.height) return;
    card.style.width = `${Math.round(rect.width * factor)}px`;
    box.style.height = `${Math.round(rect.height * factor)}px`;
    box.innerHTML = '';
    const add = (src, cls, filter) => {
      const im = document.createElement('img');
      im.src = src; im.alt = ''; im.className = cls;
      if (filter) im.style.filter = filter;
      box.appendChild(im);
    };
    add(base.currentSrc || base.src, 'zoom-base');
    slide.querySelectorAll('.ovl.on').forEach(o => add(o.currentSrc || o.src, 'zoom-ovl', o.style.filter));
    // no labels on the enlarged image: the names (and parts) are listed under it
    const items = highlighted(slide);
    legend.hidden = !items.length;
    legend.innerHTML = items.map(it =>
      `<span class="zoom-chip"><i style="background:${esc(it.color || '#2fa9c4')}"></i><b>${esc(it.name)}</b>` +
      (it.parts.length ? `<small>${esc(it.parts.join(' · '))}</small>` : '') + '</span>').join('');
    layer.classList.add('on');
    shownFor = slide;
    place(px, py);
  }
  function hide() {
    clearTimeout(timer);
    timer = 0;
    if (!shownFor) return;
    layer.classList.remove('on');
    shownFor = null;
    rect = null;
  }
  const current = target => {
    const s = target && target.closest && target.closest('.slide');
    return s && s.classList.contains('active') && !stage.classList.contains('dragging') ? s : null;
  };

  /* ---------- mouse: hover ---------- */
  let last = { x: 0, y: 0 };
  stage.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    last = { x: e.clientX, y: e.clientY };
    const s = current(e.target);
    if (!s) { hide(); return; }
    if (s === shownFor) { place(e.clientX, e.clientY); return; }
    if (timer) return;
    timer = setTimeout(() => { timer = 0; show(s, last.x, last.y); }, hoverDelay);
  });
  stage.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
  stage.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') hide(); });

  /* ---------- touch: press and hold, then slide the finger to look around ---------- */
  stage.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    const s = current(e.target);
    if (!s) return;
    start = { x: e.clientX, y: e.clientY };
    touchId = e.pointerId;
    clearTimeout(timer);
    timer = setTimeout(() => { timer = 0; show(s, start.x, start.y); }, holdDelay);
  });
  // capture phase on window: while enlarged, finger moves pan the view instead of dragging the slides
  window.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' || e.pointerId !== touchId) return;
    if (shownFor) {
      place(e.clientX, e.clientY);
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
    } else if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) {
      start = null; hide();                                     // a swipe, not a hold
    }
  }, { capture: true, passive: false });
  window.addEventListener('touchmove', e => { if (shownFor) e.preventDefault(); }, { passive: false });
  const release = e => { if (e.pointerType !== 'mouse' && e.pointerId === touchId) { start = null; touchId = null; hide(); } };
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, release));
  stage.addEventListener('contextmenu', e => { if (shownFor || timer) e.preventDefault(); });   // no image menu on a long press

  window.addEventListener('wheel', hide, { passive: true });
  window.addEventListener('scroll', () => { if (shownFor && !start) hide(); }, { passive: true });
  window.addEventListener('resize', hide);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  return { hide };
};
