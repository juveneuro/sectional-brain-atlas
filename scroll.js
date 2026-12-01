/* Sectional Brain Atlas · sagittal / coronal horizontal track
   Desktop: the shell pins to the viewport and vertical scrolling glides the track sideways
            (eased with a lerp, soft-snapping to the nearest section when you stop).
   Small or short screens: native swipe / drag with scroll-snap. */
(() => {
  const plane = document.body.dataset.plane;
  const pad = n => String(n).padStart(2, '0');

  const sets = {
    sagittal: ['Cerebral cortex', 'Internal capsule', 'Midbrain', 'Pons', 'Medulla', 'Spinal cord transition'],
    coronal: Array.from({ length: 24 }, (_, i) => `Coronal slice ${pad(i + 1)}`)
  };
  const copy = {
    'Cerebral cortex': 'The cortical origin of the descending and ascending pathways. Begin by orienting the surface landmarks and the central sulcus.',
    'Internal capsule': 'A compact white-matter corridor carrying projection fibers between cortex and deep structures.',
    'Midbrain': 'The upper brainstem level where major ascending and descending tracts pass through the cerebral peduncles.',
    'Pons': 'The bridge-shaped brainstem segment containing longitudinal pathways and transverse pontocerebellar fibers.',
    'Medulla': 'The lower brainstem level where pyramidal fibers and several sensory systems reorganize.',
    'Spinal cord transition': 'The point where brainstem organization continues into the spinal cord.'
  };
  const images = {
    sagittal: {},
    coronal: Object.fromEntries(Array.from({ length: 24 }, (_, i) => [
      i, `https://www.neuroanatomy.ca/coronalviewer/images/coronal_slices/c${i + 1}/c${i + 1}brain.png`
    ]))
  };

  const levels = sets[plane];
  const n = levels.length;
  const $ = id => document.getElementById(id);
  const shell = document.querySelector('.scroll-shell');
  const viewport = $('viewport');
  const track = $('track');
  const ticksEl = $('ticks');
  const hint = document.querySelector('.scroll-hint');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Build slides ---------- */

  const sourceCards = title => `<div class="sources">
    <details class="source-card"><summary>StatPearls</summary><div class="source-body">Placeholder: two-line summary for ${title}. Add a source link and teaching note here.</div></details>
    <details class="source-card"><summary>Wikipedia</summary><div class="source-body">Placeholder: two-line overview for ${title}. Add a source link and attribution here.</div></details>
    <details class="source-card"><summary>Radiopaedia</summary><div class="source-body">Placeholder: two-line imaging reference for ${title}. Add a source link here.</div></details>
  </div>`;

  // A small cue in each illustration showing where this section sits along the axis
  const levelMarker = i => {
    const y = 60 + (n > 1 ? i / (n - 1) : 0) * 180;
    return `<line class="level-line" x1="40" x2="380" y1="${y}" y2="${y}"/>
            <circle class="level-dot" cx="40" cy="${y}" r="4"/>
            <text class="level-label" x="48" y="${y - 8}">LEVEL ${pad(i + 1)}</text>`;
  };

  track.innerHTML = levels.map((title, i) => `
    <article class="h-slide" data-i="${i}" data-num="${pad(i + 1)}" data-image="${images[plane][i] || ''}" aria-roledescription="slide" aria-label="${title}">
      <div class="slide-copy">
        <div class="slide-index">Section ${pad(i + 1)} / ${pad(n)}</div>
        <h2>${title}</h2>
        <p>${copy[title] || `A teaching section for ${title.toLowerCase()}. Add the relevant anatomical relationships and source notes here.`}</p>
        <div class="slide-prompt"><strong>Study prompt</strong>What is the key relationship to identify at this level?</div>
      </div>
      <div class="mini-anatomy">
        <svg viewBox="0 0 420 300" aria-hidden="true">
          <ellipse class="outline" cx="210" cy="150" rx="142" ry="106"/>
          <path class="deep" d="M105 150c21-61 57-79 105-58 48-21 84-3 105 58-21 61-57 79-105 58-48 21-84-3-105-58Z"/>
          <path class="guide" d="M210 47v206M70 150h280"/>
          <path class="tract" d="M100 163c46-15 73-8 98 0 16 5 27 5 43 0 25-8 52-15 99 0"/>
          <circle class="relay" cx="140" cy="158" r="8"/>
          <circle class="relay" cx="210" cy="138" r="8"/>
          <circle class="relay" cx="280" cy="158" r="8"/>
          ${levelMarker(i)}
        </svg>
      </div>
      ${sourceCards(title)}
    </article>`).join('');

  const slides = [...track.querySelectorAll('.h-slide')];

  ticksEl.innerHTML = levels.map((t, i) => `<button type="button" data-i="${i}" aria-label="Go to section ${i + 1}: ${t}"></button>`).join('');
  const ticks = [...ticksEl.querySelectorAll('button')];
  ticks.forEach(b => b.addEventListener('click', () => go(+b.dataset.i)));

  /* ---------- Pinned panel ---------- */

  const panel = window.createInfoPanel({
    total: n,
    onPrev: () => go(active - 1),
    onNext: () => go(active + 1)
  });
  $('trackPrev').addEventListener('click', () => go(active - 1));
  $('trackNext').addEventListener('click', () => go(active + 1));

  /* ---------- State ---------- */

  const wrap = document.createElement('div');
  wrap.className = 'pin-wrap';
  shell.parentNode.insertBefore(wrap, shell);
  wrap.appendChild(shell);

  const PIN_TOP = 16;
  let pinned = false;
  let step = 500;          // px of vertical scroll per slide (pinned mode)
  let slideW = 0;          // slide width + gap
  let current = 0;         // eased position, in slide units
  let target = 0;          // where the scroll says we should be
  let active = -1;
  let lastT = performance.now();
  let snapTimer = 0;
  let running = false;

  function wrapTop() { return wrap.getBoundingClientRect().top + window.scrollY; }
  // html has scroll-behavior: smooth, so direct jumps must opt out explicitly
  function jumpTo(y) { window.scrollTo({ top: y, behavior: 'instant' }); }

  function layout(restore) {
    const wantPinned = window.innerWidth > 1000 && window.innerHeight >= 620 && !reduceMotion;
    pinned = wantPinned;
    document.body.classList.toggle('is-pinned', pinned);
    track.style.transform = '';
    if (pinned) {
      step = Math.round(Math.min(Math.max(window.innerHeight * 0.6, 360), 620));
      wrap.style.height = `${window.innerHeight - PIN_TOP * 2 + (n - 1) * step}px`;
      hint.textContent = 'Scroll to glide through sections';
      hint.classList.remove('sideways');
    } else {
      wrap.style.height = '';
      hint.textContent = 'Swipe or drag sideways';
      hint.classList.add('sideways');
    }
    // distance between slide origins (layout-based, so transforms don't skew it)
    slideW = n > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : slides[0].offsetWidth;
    // keep the visible slide after a resize
    if (restore) {
      const keep = Math.max(0, Math.min(n - 1, Math.round(current)));
      if (pinned) {
        const start = wrapTop() - PIN_TOP;
        const inZone = window.scrollY >= start && window.scrollY <= start + (n - 1) * step;
        if (inZone) jumpTo(start + keep * step);
      } else {
        viewport.scrollLeft = keep * slideW;
      }
    }
    readTarget();
    current = target;
    kick();
  }

  function readTarget() {
    if (pinned) {
      const p = (window.scrollY - (wrapTop() - PIN_TOP)) / ((n - 1) * step || 1);
      target = Math.max(0, Math.min(1, p)) * (n - 1);
    } else {
      target = slideW ? viewport.scrollLeft / slideW : 0;
    }
  }

  /* ---------- Render loop ---------- */

  function frame(t) {
    const dt = Math.min(64, t - lastT);
    lastT = t;
    readTarget();
    if (pinned && !reduceMotion) {
      const k = 1 - Math.pow(1 - 0.12, dt / 16.67);   // frame-rate independent easing
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.0005) current = target;
      track.style.transform = `translate3d(${(-current * slideW).toFixed(2)}px,0,0)`;
    } else {
      current = target;
    }
    paint();
    if (Math.abs(target - current) > 0.0005) requestAnimationFrame(frame);
    else running = false;
  }

  function kick() {
    if (running) return;
    running = true;
    lastT = performance.now();
    requestAnimationFrame(frame);
  }

  function paint() {
    for (let i = 0; i < n; i++) {
      const d = i - current;
      const ad = Math.abs(d);
      if (ad > 2.5 && slides[i]._far) continue;   // off-screen slides only need one reset
      const dc = Math.max(-1.5, Math.min(1.5, d));
      slides[i].style.setProperty('--d', dc.toFixed(4));
      slides[i].style.setProperty('--a', Math.min(ad, 1).toFixed(4));
      slides[i]._far = ad > 2.5;
    }
    panel.setProgress(n > 1 ? current / (n - 1) : 1);
    const idx = Math.max(0, Math.min(n - 1, Math.round(current)));
    if (idx !== active) setActive(idx);
  }

  function setActive(i) {
    active = i;
    slides.forEach((s, j) => s.classList.toggle('active', j === i));
    ticks.forEach((b, j) => {
      b.classList.toggle('active', j === i);
      b.classList.toggle('done', j < i);
    });
    $('trackPrev').disabled = i === 0;
    $('trackNext').disabled = i === n - 1;
    const url = slides[i].dataset.image;
    panel.setIndex(i);
    panel.setText(levels[i], url
      ? 'UBC Neuroanatomy image connected for this section.'
      : 'No UBC image connected yet; fallback illustration shown.');
    panel.showImage(url);
  }

  /* ---------- Navigation ---------- */

  function go(i) {
    i = Math.max(0, Math.min(n - 1, i));
    if (pinned) {
      window.scrollTo({ top: wrapTop() - PIN_TOP + i * step, behavior: reduceMotion ? 'auto' : 'smooth' });
    } else {
      viewport.scrollTo({ left: i * slideW, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  // Soft snap to the nearest section once scrolling settles inside the pinned zone
  function scheduleSnap() {
    clearTimeout(snapTimer);
    if (!pinned || reduceMotion) return;
    snapTimer = setTimeout(() => {
      const start = wrapTop() - PIN_TOP;
      const p = (window.scrollY - start) / step;
      if (p <= 0.02 || p >= n - 1.02) return;           // not inside the pinned zone
      const nearest = Math.round(p);
      if (Math.abs(p - nearest) * step > 2) go(nearest);
    }, 180);
  }

  window.addEventListener('scroll', () => { if (pinned) { kick(); scheduleSnap(); } }, { passive: true });
  viewport.addEventListener('scroll', () => { if (!pinned) kick(); }, { passive: true });

  // Sideways trackpad gestures move through slides in pinned mode as well
  viewport.addEventListener('wheel', e => {
    if (!pinned || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    jumpTo(window.scrollY + e.deltaX * (step / Math.max(1, slideW)) * 1.4);
  }, { passive: false });

  // Mouse drag (touch uses native scrolling)
  let drag = null;
  viewport.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, moved: 0, startLeft: viewport.scrollLeft, startY: window.scrollY };
    viewport.setPointerCapture(e.pointerId);
  });
  viewport.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.moved = Math.max(drag.moved, Math.abs(dx));
    if (drag.moved < 4) return;
    viewport.classList.add('dragging');
    if (pinned) jumpTo(drag.startY - dx * (step / slideW) * 1.2);
    else viewport.scrollLeft = drag.startLeft - dx;
  });
  const endDrag = e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const moved = drag.moved;
    drag = null;
    viewport.classList.remove('dragging');
    if (moved < 4) return;
    // flick: a short drag still advances one section
    const base = Math.round(current);
    const dir = Math.abs(dx) > 40 ? (dx < 0 ? 1 : -1) : 0;
    const dest = Math.abs(current - base) < 0.5 && dir ? base + dir : Math.round(current);
    go(dest);
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener('click', e => { if (viewport.classList.contains('dragging')) e.preventDefault(); }, true);

  // Arrow keys while the shell is on screen
  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select, [contenteditable]')) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const r = shell.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) return;
    e.preventDefault();
    go(active + (e.key === 'ArrowRight' ? 1 : -1));
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => layout(true), 120);
  });

  layout();
  setActive(0);
})();
