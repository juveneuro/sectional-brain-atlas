/* Sectional Brain Atlas · coronal plane
   A flat horizontal row of 24 coronal slices (front → back), from UBC Neuroanatomy or from the
   Visible Korean head (switch in the viewer's header; see source-switch.js). */
(() => {
  const N = 24;
  const pad = n => String(n).padStart(2, '0');
  const BASE = 'https://www.neuroanatomy.ca/coronalviewer/images/coronal_slices/';
  const fallback = document.querySelector('#storyFallback svg');
  const options = {
    fallbackSvg: fallback ? fallback.outerHTML : '',
    axis: () => 'x',
    layout: 'open',         // whole brain runs left -> right and opens at the current slice
    stack: 'row',
    stepScale: 2,           // scrolling per slice (x the original); the animation itself is unchanged
    hold: 0.65,             // 65% of each step holds the slice open, 35% moves on
    pinnedHint: 'Scroll to move through the slices'
  };

  function ubc() {
    const scroller = window.initSlideScroller(Object.assign({}, options, {
      count: N,
      aspect: 800 / 600,
      images: Array.from({ length: N }, (_, i) => `${BASE}c${i + 1}/c${i + 1}brain.png`),
      thumbs: Array.from({ length: N }, (_, i) =>
        `https://www.neuroanatomy.ca/coronalviewer/images/coronal_slices/c${i + 1}/c${i + 1}thumb.png`),
      titles: Array.from({ length: N }, (_, i) => `Coronal slice ${pad(i + 1)}`),
      captions: Array.from({ length: N }, () => '')   // no section notes yet; the caption line is hidden
    }));
    // Region list in the right panel; a selected region is highlighted on every slice that has it
    window.initRegionPicker({ plane: 'coronal', prefix: 'c', scroller, base: BASE });
    // Hover (mouse) or press and hold (touch) the current slice to enlarge it
    if (window.initSlideZoom) window.initSlideZoom({ stage: document.getElementById('stage'), aspect: 800 / 600 });
  }

  if (window.startAtlasPlane) window.startAtlasPlane({ plane: 'coronal', ubc, options });
  else ubc();
})();
