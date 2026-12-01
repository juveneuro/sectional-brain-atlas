NeuroPathways Lab
==================

This folder contains the current static website prototype.

Open locally:
- Double-click index.html. All links point to real files, so the site works without a server.
  An internet connection is still needed for the UBC and Wikimedia images.
- Or serve it: open a terminal here, run  python -m http.server 8000 , visit http://localhost:8000

Pages:
- index.html       Home
- about/           About & credits: purpose, how to use, UBC (CC BY-NC-SA 4.0) and Wikimedia credits
- sagittal/        Sagittal plane: "coming soon" page (no labelled sagittal sections yet)
- coronal/         Coronal plane: flat row of the 24 UBC slices; scrolling selects and enlarges one at a time.
                   A small orientation inset (c{n}thumb.png) shows where the slice sits in the whole brain.
- horizontal/      Horizontal plane: UBC orientation thumbnail (h{n}thumb.png, cut line on the whole brain)
                   next to a column of the 20 UBC slices (h1 = top, h20 = brainstem); pathway toggle

Main files:
- styles.css       Shared tokens, header/nav, hero, cards, entrance animation, reduced-motion rules
- layout.css       Two-column layout, pinned info panel, image cross-fade, source cards
- scroll.css       Scroll shell, horizontal slide track, pinned mode, progress ticks
- horizontal.css   Horizontal-plane section stack, view toggle, pathway list
- common.js        Nav pill, staggered reveals, card spotlight (all pages)
- panel.js         Info panel: image cross-fade, title swap, counter, progress bar
- slides.css       Slide selector (image + number only)
- slides.js        Shared slide selector: pinning, easing, enlarge-on-select, drag, ticks, keys
- coronal.js       Coronal page setup (row of slides)
- horizontal.js    Horizontal page setup (side-view cut + column of slides) and pathway toggle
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

How the scroll motion works:
- Desktop (wider than 1000px, at least 620px tall): the section block pins to the screen and
  normal vertical scrolling moves the track sideways. Movement is eased every frame and softly
  snaps to the nearest section when scrolling stops. Drag, sideways trackpad swipes, the tick bar,
  the arrow buttons and the left/right arrow keys also work.
- Smaller screens: native swipe with scroll-snap, plus the same ticks and buttons.
- prefers-reduced-motion turns off the easing, parallax and pinning.
- Tuning (slides.js): "step" = pixels of scroll per slide, 0.12 = easing strength,
  S1 / S2 = how small the neighbouring / distant slides get, GAP = space between slides.

Unused legacy files: plane.js and vertical.js are not loaded by any page.

Image sources:
UBC Neuroanatomy image and overlay URLs are connected in coronal.js, horizontal.js and data/regions.js.
Review the UBC Neuroanatomy licensing and attribution requirements before redistribution or publication.
Wikimedia Commons images are shown with their file name, author and licence under the panel image;
keep that credit line if you reuse them.
