/* Sectional Brain Atlas · coronal plane
   A flat horizontal row of the 24 UBC coronal slices (front → back). */
(() => {
  const N = 24;
  const pad = n => String(n).padStart(2, '0');
  const BASE = 'https://www.neuroanatomy.ca/coronalviewer/images/coronal_slices/';
  const scroller = window.initSlideScroller({
    count: N,
    aspect: 800 / 600,
    images: Array.from({ length: N }, (_, i) =>
      `https://www.neuroanatomy.ca/coronalviewer/images/coronal_slices/c${i + 1}/c${i + 1}brain.png`),
    thumbs: Array.from({ length: N }, (_, i) =>
      `https://neuroanatomy.ca/coronalviewer/images/coronal_slices/c${i + 1}/c${i + 1}thumb.png`),
    titles: Array.from({ length: N }, (_, i) => `Coronal slice ${pad(i + 1)}`),
    captions: Array.from({ length: N }, () => 'UBC Neuroanatomy image connected for this section.'),
    fallbackSvg: document.querySelector('#storyFallback svg').outerHTML,
    axis: () => 'x',
    layout: 'open',         // whole brain runs left -> right and opens at the current slice
    stack: 'row',
    stepScale: 2,           // scrolling per slice (x the original); the animation itself is unchanged
    hold: 0.65,             // 65% of each step holds the slice open, 35% moves on
    pinnedHint: 'Scroll to move through the slices'
  });

  // Region list in the right panel; a selected region is highlighted on every slice that has it
  window.initRegionPicker({ plane: 'coronal', prefix: 'c', scroller, base: BASE });
})();
