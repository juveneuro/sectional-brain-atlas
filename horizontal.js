/* Sectional Brain Atlas · horizontal plane
   Left pane: a side view of the brain with a horizontal cutting line, next to a column of the
   20 UBC horizontal slices (h1 = top of the brain → h20 = brainstem / cerebellum).
   Scrolling moves the cut down and enlarges the slice at that level. */
(() => {
  const N = 20;
  const pad = n => String(n).padStart(2, '0');
  const $ = id => document.getElementById(id);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const pathways = [
    { title: 'Sensory pathways', items: ['Dorsal column–medial lemniscus', 'Spinothalamic', 'Trigeminal'],
      text: 'Trace where primary input enters, where it crosses, and where it reaches the thalamus or cortex.' },
    { title: 'Motor pathways', items: ['Corticospinal', 'Corticobulbar'],
      text: 'Follow descending motor fibers from cortex through the internal capsule and brainstem.' },
    { title: 'Cerebellar pathways', items: ['Spinocerebellar tracts', 'Cerebellar peduncles', 'Cerebellar cortex'],
      text: 'Keep the cerebellar relay sequence in view, from spinal input to cerebellar cortex.' },
    { title: 'Clinical correlations', items: ['Medial lemniscus lesion', 'Spinothalamic lesion', 'Internal capsule lesion', 'Brainstem stroke syndromes', 'Thalamic sensory syndrome'],
      text: 'Connect pathway anatomy to lesion localization and the expected sensory or motor findings.' }
  ];

  /* ---------- Slides (+ UBC orientation thumbnail showing the cut on the whole brain) ---------- */

  const narrow = () => window.innerWidth <= 1000;
  const scroller = window.initSlideScroller({
    count: N,
    aspect: 800 / 700,
    images: Array.from({ length: N }, (_, i) =>
      `https://www.neuroanatomy.ca/horizontalviewer/images/horizontal_slices/h${i + 1}/h${i + 1}brain.png`),
    titles: Array.from({ length: N }, (_, i) => `Horizontal slice ${pad(i + 1)}`),
    captions: Array.from({ length: N }, () => 'UBC Neuroanatomy image connected for this section.'),
    fallbackSvg: document.querySelector('#storyFallback svg').outerHTML,
    axis: () => 'x',
    layout: 'open',         // whole brain runs top -> bottom and opens at the current slice
    stack: 'tilt',
    // UBC photographed the lower levels closer up; shrink h15-h20 to roughly match the rest
    imageScale: Array.from({ length: N }, (_, i) => (i >= 14 ? 0.5 : 1)),
    stepScale: 2,           // scrolling per slice (x the original); the animation itself is unchanged
    hold: 0.65,             // 65% of each step holds the slice open, 35% moves on
    thumbs: Array.from({ length: N }, (_, i) =>
      `https://neuroanatomy.ca/horizontalviewer/images/horizontal_slices/h${i + 1}/h${i + 1}thumb.png`),
    pinnedHint: 'Scroll to cut down through the levels'
  });

  // Region list in the right panel; a selected region is highlighted on every slice that has it
  const regionPicker = window.initRegionPicker({
    plane: 'horizontal', prefix: 'h', scroller,
    base: 'https://www.neuroanatomy.ca/horizontalviewer/images/horizontal_slices/'
  });

  /* ---------- Pathway view ---------- */

  const picker = $('pathwayPicker');
  picker.innerHTML = pathways.map((p, i) => `
    <button type="button" data-path="${i}" data-num="${pad(i + 1)}">
      <strong>${p.title}</strong>
      <div class="pathway-chips">${p.items.map(x => `<span>${x}</span>`).join('')}</div>
    </button>`).join('');

  const toggle = document.querySelector('.view-toggle');
  const toggleBtns = [...toggle.querySelectorAll('button')];
  const pill = document.createElement('span');
  pill.className = 'toggle-pill';
  toggle.prepend(pill);
  const placePill = b => {
    pill.style.width = `${b.offsetWidth}px`;
    pill.style.transform = `translateX(${b.offsetLeft - 3}px)`;
  };

  const panes = { sections: $('sectionsPane'), pathways: $('pathwaysPane') };
  const sectionOnly = [document.querySelector('.panel-meta'), document.querySelector('.panel-progress'), document.querySelector('.panel-ticks'), document.querySelector('.region-picker')];
  const panel = { title: $('storyTitle'), caption: $('storyCaption') };
  let view = 'sections';

  function switchView(next) {
    if (next === view) return;
    const prev = view;
    view = next;
    toggleBtns.forEach(b => {
      b.classList.toggle('active', b.dataset.view === next);
      b.setAttribute('aria-pressed', b.dataset.view === next);
    });
    placePill(toggleBtns.find(b => b.dataset.view === next));
    panes[prev].classList.add('leaving');
    setTimeout(() => {
      panes[prev].hidden = true;
      panes[prev].classList.remove('leaving');
      panes[next].hidden = false;
      panes[next].classList.add('leaving');
      requestAnimationFrame(() => requestAnimationFrame(() => panes[next].classList.remove('leaving')));
      sectionOnly.forEach(el => { if (el) el.style.display = next === 'sections' ? '' : 'none'; });
      if (next === 'sections') {
        scroller.setEnabled(true);
      } else {
        regionPicker.clear();
        scroller.setEnabled(false);
        selectPathway(picker.querySelector('button.active') || picker.querySelector('button'));
      }
      document.querySelector('.view-toggle').scrollIntoView({ block: 'start', behavior: 'instant' });
      window.scrollBy({ top: -80, behavior: 'instant' });
    }, reduceMotion ? 0 : 280);
  }

  function selectPathway(b) {
    picker.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
    const p = pathways[+b.dataset.path];
    panel.title.textContent = p.title;
    panel.caption.textContent = p.text;
    const img = document.querySelectorAll('.info-image img');
    img.forEach(x => x.classList.remove('show'));
    $('storyFallback').classList.add('show');
  }

  toggleBtns.forEach(b => b.addEventListener('click', () => switchView(b.dataset.view)));
  picker.querySelectorAll('button').forEach(b => b.addEventListener('click', () => selectPathway(b)));

  pill.style.transition = 'none';
  placePill(toggleBtns.find(b => b.classList.contains('active')));
  requestAnimationFrame(() => requestAnimationFrame(() => { pill.style.transition = ''; }));
})();
