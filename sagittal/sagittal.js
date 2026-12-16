/* Sectional Brain Atlas · sagittal plane (preview)
   24 sagittal sections cut from the Visible Korean male head real-colour volume, midline -> lateral,
   3 mm apart, with the same specimen's 7T MRI resliced on the same grid (Photo / 7T MRI switch).
   Region outlines are cut from the dataset's STL surface models and fit both image types (see
   preview/tools/vk_build_sagittal.py, vk_register_mri.py and vk_build_mri_slices.py). */
(() => {
  const N = 24;
  const pad = n => String(n).padStart(2, '0');
  const META = window.VK_META || {};
  const size = META.size || [822, 938];
  const MODES = {
    photo: { dir: 'photo', tag: 'Visible Korean · Photo' },
    mri: { dir: 'mri', tag: 'Visible Korean · 7T MRI' }
  };
  let mode = 'photo';
  const url = (m, i) => `img/${MODES[m].dir}/s${pad(i + 1)}.jpg`;
  const images = Array.from({ length: N }, (_, i) => url(mode, i));

  // Reuse the notes and Commons images written for the other planes where the structure is the same
  const notes = window.REGION_NOTES || {}, pics = window.REGION_IMAGES || {};
  Object.entries(META.alias || {}).forEach(([vk, ubc]) => {
    if (notes[ubc] && !notes[vk]) notes[vk] = notes[ubc];
    if (pics[ubc] && !pics[vk]) pics[vk] = pics[ubc];
  });

  const scroller = window.initSlideScroller({
    count: N,
    aspect: size[0] / size[1],
    images,
    thumbs: Array.from({ length: N }, (_, i) => `img/thumb/s${pad(i + 1)}.png`),
    titles: Array.from({ length: N }, (_, i) => `Sagittal slice ${pad(i + 1)}`),
    captions: Array.from({ length: N }, (_, i) => (META.captions || [])[i] || ''),
    fallbackSvg: (document.querySelector('#storyFallback svg') || { outerHTML: '' }).outerHTML,
    axis: () => 'x',
    layout: 'open',
    stack: 'row',
    stepScale: 2,
    hold: 0.65,
    pinnedHint: 'Scroll to move through the slices'
  });

  // The panel labels its section image "UBC Neuroanatomy" unless told otherwise
  const show = scroller.panel.showImage;
  scroller.panel.showImage = (u, tag) => show(u, tag || MODES[mode].tag);
  scroller.refreshPanel();

  window.initRegionPicker({ plane: 'sagittal', prefix: 's', scroller, base: 'img/ovl/' });

  /* ---------- Enlarge: hover (mouse) or press and hold (touch) the current slice ---------- */
  const stage = document.getElementById('stage');
  if (window.initSlideZoom) window.initSlideZoom({ stage, aspect: size[0] / size[1] });

  /* ---------- Photo / 7T MRI switch (button or the M key) ---------- */
  const buttons = [...document.querySelectorAll('.mode-btn')];
  function setMode(m) {
    if (m === mode || !MODES[m]) return;
    mode = m;
    for (let i = 0; i < N; i++) images[i] = url(m, i);
    // slides already loaded switch now; the rest load the new type when they come into view
    [...stage.querySelectorAll('.slide')].forEach((s, i) => {
      const img = s.querySelector('img');
      if (img && img.dataset.req) img.src = images[i];
    });
    stage.dataset.mode = m;
    const note = document.getElementById('mriNote');
    if (note) note.hidden = m !== 'mri';
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    // keep a structure's Commons picture in the panel if one is selected; otherwise show this section
    if (!document.querySelector('.region-item[aria-pressed="true"]')) scroller.refreshPanel();
  }
  buttons.forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  document.addEventListener('keydown', e => {
    if (e.key && e.key.toLowerCase() === 'm' && !e.target.closest('input, select, textarea')) {
      setMode(mode === 'photo' ? 'mri' : 'photo');
    }
  });
})();
