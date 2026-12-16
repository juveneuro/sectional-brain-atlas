/* Sectional Brain Atlas · image source switch (UBC Neuroanatomy / Visible Korean)
   The choice comes from ?src=ubc|vk in the address (so a link keeps it), else the last choice on this
   device, else UBC. Switching reloads the page with the other source.

   Page script:
     window.startAtlasPlane({
       plane: 'coronal',
       ubc: () => { ...existing UBC setup... },
       options: { axis, layout, stack, stepScale, hold, pinnedHint }   // shared slide behaviour
     });
   Visible Korean data: ../vk/<plane>/data/vk-data.js (window.VK_PLANE, from preview/tools/vk_build_plane.py). */
(() => {
  const KEY = 'atlas-source';
  const SOURCES = { ubc: 'UBC', vk: 'Visible Korean' };

  function current() {
    const q = new URLSearchParams(location.search).get('src');
    if (q && SOURCES[q]) return q;
    try { const s = localStorage.getItem(KEY); if (s && SOURCES[s]) return s; } catch (e) { /* private mode */ }
    return 'ubc';
  }

  function go(src) {
    try { localStorage.setItem(KEY, src); } catch (e) { /* ignore */ }
    const u = new URL(location.href);
    u.searchParams.set('src', src);
    location.replace(u.toString());
  }

  function renderSwitch(src) {
    const head = document.querySelector('.scroll-head');
    if (!head) return;
    const box = document.createElement('div');
    box.className = 'modality source-switch';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Image source');
    box.innerHTML = Object.entries(SOURCES).map(([k, label]) =>
      `<button type="button" class="mode-btn" data-src="${k}" aria-pressed="${k === src}">${label}</button>`).join('');
    head.insertBefore(box, head.children[1] || null);
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-src]');
      if (b && b.dataset.src !== src) go(b.dataset.src);
    });
  }

  function loadScript(url) {
    return new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = url; s.onload = ok; s.onerror = () => fail(new Error('Could not load ' + url));
      document.body.appendChild(s);
    });
  }

  const VK_CREDIT = 'Section images and region outlines: Visible Korean male head dataset, Kim, C. Y. &amp; Park, J. S. (2026), Zenodo, ' +
    '<a href="https://doi.org/10.5281/zenodo.22759852" target="_blank" rel="noopener">doi:10.5281/zenodo.22759852</a>, ' +
    '<a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noopener">CC BY-NC 4.0</a>. Resliced and outlined for this site';
  const CREDITS_LINK = ' · <a href="../about/index.html#credits">Credits</a>';

  function startVk(plane, options) {
    const D = window.VK_PLANE;
    const m = D.meta, N = m.count, pre = D.prefix, base = `../vk/${plane}/img/`;
    const pad = n => String(n).padStart(2, '0');

    // region list data for this plane, and the notes / Commons images of matching UBC structures
    window.UBC_REGIONS = Object.assign(window.UBC_REGIONS || {}, { [plane]: D.regions });
    window.REGION_CATEGORIES = D.categories;
    const notes = window.REGION_NOTES || {}, pics = window.REGION_IMAGES || {};
    Object.entries(m.alias || {}).forEach(([vk, ubc]) => {
      if (notes[ubc] && !notes[vk]) notes[vk] = notes[ubc];
      if (pics[ubc] && !pics[vk]) pics[vk] = pics[ubc];
    });

    const label = plane[0].toUpperCase() + plane.slice(1);
    const scroller = window.initSlideScroller(Object.assign({}, options, {
      count: N,
      aspect: m.size[0] / m.size[1],
      images: Array.from({ length: N }, (_, i) => `${base}photo/${pre}${pad(i + 1)}.jpg`),
      thumbs: Array.from({ length: N }, (_, i) => `${base}thumb/${pre}${pad(i + 1)}.png`),
      titles: Array.from({ length: N }, (_, i) => `${label} slice ${pad(i + 1)}`),
      captions: m.captions
    }));
    const show = scroller.panel.showImage;
    scroller.panel.showImage = (u, tag) => show(u, tag || 'Visible Korean');
    scroller.refreshPanel();
    window.initRegionPicker({ plane, prefix: pre, scroller, base: `${base}ovl/` });
    if (window.initSlideZoom) window.initSlideZoom({ stage: document.getElementById('stage'), aspect: m.size[0] / m.size[1] });
    // credit under the viewer and in the footer
    const below = document.querySelector('.source-credit');
    if (below) below.innerHTML = VK_CREDIT + CREDITS_LINK;
    const credit = document.querySelector('footer .credit');
    if (credit) credit.innerHTML = VK_CREDIT + '.';
    return scroller;
  }

  window.startAtlasPlane = function startAtlasPlane({ plane, ubc, options }) {
    const src = current();
    renderSwitch(src);
    document.body.dataset.source = src;
    if (src !== 'vk') return ubc();
    loadScript(`../vk/${plane}/data/vk-data.js`)
      .then(() => startVk(plane, options))
      .catch(err => { console.error(err); document.body.dataset.source = 'ubc'; ubc(); });
  };
})();
