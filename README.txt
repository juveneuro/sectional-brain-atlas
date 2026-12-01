Sectional Brain Atlas
==================

This folder contains the current static website prototype.

Open locally:
- Double-click index.html. All links point to real files, so the site works without a server.
  An internet connection is still needed for the UBC and Wikimedia images.
- Or serve it: open a terminal here, run  python -m http.server 8000 , visit http://localhost:8000

Pages (menu order: Home, Coronal, Horizontal, Sagittal, About):
- index.html       Home
- coronal/         Plane 01. The 24 UBC slices form a "whole brain" running left -> right that opens at
                   the current slice. Orientation inset (c{n}thumb.png) in the top-left corner.
- horizontal/      Plane 02. The 20 UBC slices form a "whole brain" running top -> bottom (h1 = top,
                   h20 = brainstem) that opens at the current slice. Orientation inset; pathway toggle.
- sagittal/        Plane 03. "Coming soon" page (no labelled sagittal sections yet)
- about/           About & credits: author, purpose, how to use, UBC (CC BY-NC-SA 4.0) and Wikimedia credits

Main files:
- styles.css       Shared tokens, header/nav, hero, cards, entrance animation, reduced-motion rules
- layout.css       Two-column layout, pinned info panel, image cross-fade, source cards
- scroll.css       Scroll shell, horizontal slide track, pinned mode, progress ticks
- horizontal.css   Horizontal-plane section stack, view toggle, pathway list
- common.js        Top menu pill, floating side menu (desktop), bottom navigation bar (narrow screens),
                   staggered reveals, card spotlight (all pages)
- panel.js         Info panel: image cross-fade, title swap, counter, progress bar
- slides.css       Slide stage: slice label, "Go to" input field, layout-specific rules
- slides.js        Shared slide engine. Layouts: 'row' (original), 'stack' (trial 1), 'open' (current:
                   whole brain that opens at the current slice). Pinning, easing, sticky scroll steps,
                   click / tick / "Go to" glide, drag, keys, region highlight hooks
- coronal.js       Coronal page setup (layout 'open', axis left -> right)
- horizontal.js    Horizontal page setup (layout 'open', axis top -> bottom) and pathway toggle
- scroll.js        Former sagittal text-slide track (not loaded now; kept for when sagittal images exist)
- regions.js       Region picker: list in the right panel, one-at-a-time highlight on every slice,
                   Wikimedia Commons image + credit, Wikipedia / Radiopaedia / StatPearls notes
- regions.css      Region list, overlay fade-in, faded slices, part labels
- data/regions.js        Region name -> slices -> UBC overlay files (+ painted area of each sub-part)
- data/region-notes.js   Short notes per region for the three source cards, written for this site
- data/region-images.js  Wikimedia Commons image, author and licence per region

Region highlights:
- Each region is listed once, in the order it first appears (c1 -> c24, h1 -> h20).
- Sub-parts are grouped ("Caudate Nucleus - Head" -> Caudate Nucleus); on the slides each
  highlight carries its part name ("Head", "Body" ...).
- Click a region to highlight it on every slice that contains it; slices without it fade.
  Click it again, or press Esc, to clear.
- Rebuild the data (needs Node 18+ and internet), from the folder above site/:
    node tools/build-regions.js     UBC region lists and part positions
    node tools/build-images.js      Wikimedia Commons images and credits
  Edit site/data/region-notes.js by hand to change the notes or the Wikipedia article used.

How the scroll motion works ("open" layout):
- Desktop (wider than 1000px, at least 620px tall): the section block pins to the screen and page
  scroll moves through the brain. The current slice stays at the centre; the brain slides past it.
- Sticky steps: ~65% of each slice's scroll holds it still, ~35% moves to the next (cfg.hold).
- Layering (z-index) follows the brain from slice 1, so a leaving slice slides under the one before it.
- Clicking a slice, a tick, or using the "Go to" field glides straight to that slice (0.4-0.9 s).
- Each side of the brain is squeezed as needed so the first and last slices stay in view.
- Smaller screens: swipe / drag, the same ticks, buttons and "Go to" field.
- prefers-reduced-motion turns off the easing and pinning.
- Tuning: coronal.js / horizontal.js -> stepScale (scroll per slice), hold;
  slides.js OPEN -> tilt, sStack / sNear (sizes), satStack / satNear (saturation), nearToStack;
  measureOpen -> current-slice size (40% of the stage).

Unused legacy files: plane.js and vertical.js are not loaded by any page.

Image sources:
UBC Neuroanatomy image and overlay URLs are connected in coronal.js, horizontal.js and data/regions.js.
Review the UBC Neuroanatomy licensing and attribution requirements before redistribution or publication.
Wikimedia Commons images are shown with their file name, author and licence under the panel image;
keep that credit line if you reuse them.
