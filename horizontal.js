/* Sectional Brain Atlas · horizontal plane
   20 horizontal slices (h1 = top of the brain → h20 = brainstem / cerebellum) forming a "whole brain"
   running top -> bottom that opens at the current slice, from UBC Neuroanatomy or from the Visible
   Korean head (switch in the viewer's header; see source-switch.js). (The pathway list that used to
   live here is now on the Pathways page.) */
(() => {
  const N = 20;
  const pad = n => String(n).padStart(2, '0');
  const BASE = 'https://www.neuroanatomy.ca/horizontalviewer/images/horizontal_slices/';
  const fallback = document.querySelector('#storyFallback svg');
  const options = {
    fallbackSvg: fallback ? fallback.outerHTML : '',
    // phones/tablets (not pinned): the brain runs top -> bottom, so swipe up/down to change slices;
    // desktop keeps 'x' (page scroll drives the slices there, sideways trackpad swipes also work)
    axis: () => (window.innerWidth <= 1000 ? 'y' : 'x'),
    layout: 'open',         // whole brain runs top -> bottom and opens at the current slice
    stack: 'tilt',
    stepScale: 2,           // scrolling per slice (x the original); the animation itself is unchanged
    hold: 0.65,             // 65% of each step holds the slice open, 35% moves on
    pinnedHint: 'Scroll to cut down through the levels'
  };

  function ubc() {
    const scroller = window.initSlideScroller(Object.assign({}, options, {
      count: N,
      aspect: 800 / 700,
      images: Array.from({ length: N }, (_, i) => `${BASE}h${i + 1}/h${i + 1}brain.png`),
      titles: Array.from({ length: N }, (_, i) => `Horizontal slice ${pad(i + 1)}`),
      captions: Array.from({ length: N }, () => ''),   // no section notes yet; the caption line is hidden
      // UBC photographed the lower levels closer up; shrink h15-h20 to roughly match the rest
      imageScale: Array.from({ length: N }, (_, i) => (i >= 14 ? 0.5 : 1)),
      thumbs: Array.from({ length: N }, (_, i) =>
        `https://www.neuroanatomy.ca/horizontalviewer/images/horizontal_slices/h${i + 1}/h${i + 1}thumb.png`)
    }));
    // Region list in the right panel; a selected region is highlighted on every slice that has it
    window.initRegionPicker({ plane: 'horizontal', prefix: 'h', scroller, base: BASE });
    // Hover (mouse) or press and hold (touch) the current slice to enlarge it
    if (window.initSlideZoom) window.initSlideZoom({ stage: document.getElementById('stage'), aspect: 800 / 700 });
  }

  if (window.startAtlasPlane) window.startAtlasPlane({ plane: 'horizontal', ubc, options });
  else ubc();
})();
