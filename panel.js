/* Sectional Brain Atlas · pinned info panel
   Cross-fades images, swaps title/caption smoothly and drives the counter + progress bar.
   Used by scroll.js (sagittal / coronal) and horizontal.js. */
window.createInfoPanel = function createInfoPanel({ total, onPrev, onNext }) {
  const $ = id => document.getElementById(id);
  const stage = document.querySelector('.info-image');
  const fallback = $('storyFallback');
  const text = document.querySelector('.panel-text');
  const titleEl = $('storyTitle');
  const captionEl = $('storyCaption');
  const countEl = $('panelCount');
  const barEl = $('panelBar');
  const prevBtn = $('panelPrev');
  const nextBtn = $('panelNext');
  const tagEl = stage.querySelector('.image-tag');

  // Two image layers so the old one fades out while the new one fades in
  const baseImg = $('storyImage');
  const layers = [baseImg, baseImg.cloneNode()];
  layers[1].removeAttribute('id');
  stage.insertBefore(layers[1], baseImg.nextSibling);
  let front = 0;
  let wantedUrl = null;
  let loadTimer = 0;
  let textTimer = 0;
  let currentTitle = titleEl.textContent;
  const failed = new Set();

  if (prevBtn) prevBtn.addEventListener('click', onPrev);
  if (nextBtn) nextBtn.addEventListener('click', onNext);

  function showFallback() {
    layers.forEach(l => l.classList.remove('show'));
    fallback.classList.add('show');
    stage.classList.remove('loading');
    if (tagEl) tagEl.textContent = 'Illustration';
  }

  // tag: the small source label on the image ("UBC Neuroanatomy" unless told otherwise)
  function showImage(url, tag) {
    wantedUrl = url;
    clearTimeout(loadTimer);
    stage.classList.toggle('is-diagram', !!tag);
    if (!url || failed.has(url)) { showFallback(); return; }
    if (layers[front].classList.contains('show') && layers[front].getAttribute('src') === url) {
      if (tagEl) tagEl.textContent = tag || 'UBC Neuroanatomy';
      return;
    }
    stage.classList.add('loading');
    // small delay so fast scrubbing doesn't request every image along the way
    loadTimer = setTimeout(() => {
      const back = 1 - front;
      const layer = layers[back];
      let settled = false;
      const done = ok => {
        if (settled || wantedUrl !== url) return;
        settled = true;
        stage.classList.remove('loading');
        if (!ok) { failed.add(url); showFallback(); return; }
        layer.classList.add('show');
        layers[front].classList.remove('show');
        fallback.classList.remove('show');
        front = back;
        if (tagEl) tagEl.textContent = tag || 'UBC Neuroanatomy';
      };
      layer.onload = () => done(true);
      layer.onerror = () => done(false);
      layer.src = url;
      if (layer.complete && layer.naturalWidth) done(true);
    }, 90);
  }

  function setText(title, caption) {
    if (title === currentTitle && captionEl.textContent === caption) return;
    currentTitle = title;
    clearTimeout(textTimer);
    text.classList.add('swap');
    textTimer = setTimeout(() => {
      titleEl.textContent = title;
      captionEl.textContent = caption;
      captionEl.hidden = !caption;          // no caption for this section: hide the line
      text.classList.remove('swap');
    }, 180);
  }

  function setIndex(i) {
    const pad = n => String(n).padStart(2, '0');
    if (countEl) countEl.innerHTML = `<b>${pad(i + 1)}</b> / ${pad(total)}`;
    if (prevBtn) prevBtn.disabled = i <= 0;
    if (nextBtn) nextBtn.disabled = i >= total - 1;
  }

  // continuous 0..1 progress, updated every frame by the scroller
  function setProgress(p) {
    if (barEl) barEl.style.transform = `scaleX(${Math.max(0, Math.min(1, p))})`;
  }

  fallback.classList.add('show');
  return { showImage, setText, setIndex, setProgress };
};
