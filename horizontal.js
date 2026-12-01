/* Sectional Brain Atlas · horizontal plane
   The 20 UBC horizontal slices (h1 = top of the brain → h20 = brainstem / cerebellum) form a
   "whole brain" running top -> bottom that opens at the current slice. (The pathway list that used
   to live here is now on the Pathways page.) */
(() => {
  const N = 20;
  const pad = n => String(n).padStart(2, '0');

  /* ---------- Slides (+ UBC orientation thumbnail showing the cut on the whole brain) ---------- */

  const scroller = window.initSlideScroller({
    count: N,
    aspect: 800 / 700,
    images: Array.from({ length: N }, (_, i) =>
      `https://www.neuroanatomy.ca/horizontalviewer/images/horizontal_slices/h${i + 1}/h${i + 1}brain.png`),
    titles: Array.from({ length: N }, (_, i) => `Horizontal slice ${pad(i + 1)}`),
    captions: Array.from({ length: N }, () => 'UBC Neuroanatomy image connected for this section.'),
    fallbackSvg: document.querySelector('#storyFallback svg').outerHTML,
    // phones/tablets (not pinned): the brain runs top -> bottom, so swipe up/down to change slices;
    // desktop keeps 'x' (page scroll drives the slices there, sideways trackpad swipes also work)
    axis: () => (window.innerWidth <= 1000 ? 'y' : 'x'),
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
  window.initRegionPicker({
    plane: 'horizontal', prefix: 'h', scroller,
    base: 'https://www.neuroanatomy.ca/horizontalviewer/images/horizontal_slices/'
  });
})();
