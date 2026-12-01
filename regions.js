/* NeuroPathways Lab · region picker
   Right-hand panel lists every region found in the plane's UBC slices (once each, in order of
   first appearance). Selecting one highlights it on every slide that contains it, fades the rest,
   shows a Wikimedia Commons image of the region and fills the three source cards with notes.

   Usage: window.initRegionPicker({ plane: 'coronal', prefix: 'c', scroller, base }) */
window.initRegionPicker = function initRegionPicker({ plane, prefix, scroller, base }) {
  const $ = id => document.getElementById(id);
  const data = (window.UBC_REGIONS || {})[plane];
  const NOTES = window.REGION_NOTES || {};
  const IMAGES = window.REGION_IMAGES || {};
  const list = $('regionList');
  const search = $('regionSearch');
  const countEl = $('regionCount');
  const credit = $('imageCredit');
  const sourcesEl = $('regionSources');
  if (!data || !list) return { clear() {} };

  const panel = scroller.panel;
  const enc = encodeURIComponent;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const regions = data.regions.map(r => {
    const idx = Object.keys(r.slices).map(Number).sort((a, b) => a - b);
    const parts = [...new Set(Object.values(r.slices).flat().map(e => e.part).filter(Boolean))];
    return { ...r, idx, parts };
  });
  const range = r => r.idx.length === 1
    ? `${prefix}${r.idx[0] + 1}`
    : `${prefix}${r.idx[0] + 1}–${prefix}${r.idx[r.idx.length - 1] + 1}`;

  /* ---------- List ---------- */

  countEl.textContent = `Regions · ${regions.length}`;
  list.innerHTML = regions.map((r, i) => `
    <li><button type="button" class="region-item" data-i="${i}" aria-pressed="false">
      <span class="region-name">${esc(r.name)}</span>
      <span class="region-range" title="${r.idx.length} section${r.idx.length > 1 ? 's' : ''}">${range(r)}</span>
    </button></li>`).join('');
  const buttons = [...list.querySelectorAll('.region-item')];

  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    buttons.forEach((b, i) => { b.parentElement.hidden = !!q && !regions[i].name.toLowerCase().includes(q); });
  });

  /* ---------- Source cards ---------- */

  const SOURCES = [
    { key: 'w', name: 'Wikipedia', link: r => `https://en.wikipedia.org/wiki/${enc((NOTES[r.name] && NOTES[r.name].wiki || r.name).replace(/ /g, '_'))}`, linkText: 'Open the Wikipedia article' },
    { key: 'r', name: 'Radiopaedia', link: r => `https://radiopaedia.org/search?q=${enc(r.name)}&scope=articles`, linkText: 'Search Radiopaedia' },
    { key: 's', name: 'StatPearls', link: r => `https://www.ncbi.nlm.nih.gov/books/NBK430685/?term=${enc(r.name)}`, linkText: 'Search StatPearls (NCBI Bookshelf)' }
  ];
  const openState = {};
  function renderSources(r) {
    sourcesEl.querySelectorAll('details').forEach(d => { openState[d.dataset.key] = d.open; });
    const note = r && NOTES[r.name];
    sourcesEl.innerHTML = SOURCES.map(src => {
      const text = note ? note[src.key] : '';
      const preview = r ? (text || 'No note yet for this region.') : 'Select a region to see notes.';
      const body = r
        ? `${text ? `<p>${esc(text)}</p>` : ''}<a href="${src.link(r)}" target="_blank" rel="noopener">${src.linkText} ↗</a><span class="note-src">Short note written for this site.</span>`
        : 'Choose a region from the list above. A short note and a link to the source will appear here.';
      return `<details class="source-card" data-key="${src.key}"${openState[src.key] ? ' open' : ''}>
        <summary>${src.name}<span class="source-preview">${esc(preview)}</span></summary>
        <div class="source-body">${body}</div>
      </details>`;
    }).join('');
  }

  /* ---------- Selection (one at a time) ---------- */

  let selected = -1;

  function select(i) {
    if (i === selected) { clear(); return; }
    selected = i;
    const r = regions[i];
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', j === i));
    scroller.setHighlight({ base, slices: r.slices, name: r.name, hasParts: r.parts.length > 0 });
    scroller.setPanelLock(true);

    const parts = r.parts.length ? ` · Parts: ${r.parts.join(', ')}` : '';
    panel.setText(r.name, `Highlighted in ${r.idx.length} section${r.idx.length > 1 ? 's' : ''} (${range(r)})${parts}`);

    const img = IMAGES[r.name];
    if (img) {
      panel.showImage(img.thumb, 'Wikimedia Commons');
      credit.innerHTML = `Image: <a href="${img.page}" target="_blank" rel="noopener">${esc(img.file.replace(/_/g, ' '))}</a> · ${esc(img.artist)} · ${esc(img.license)}`;
      credit.hidden = false;
    } else {
      scroller.refreshPanel();
      panel.setText(r.name, `Highlighted in ${r.idx.length} section${r.idx.length > 1 ? 's' : ''} (${range(r)})${parts}`);
      credit.innerHTML = 'No Wikimedia Commons image found for this region; showing the current section.';
      credit.hidden = false;
    }
    renderSources(r);
  }

  function clear() {
    if (selected < 0) return;
    selected = -1;
    buttons.forEach(b => b.setAttribute('aria-pressed', 'false'));
    scroller.setHighlight(null);
    scroller.setPanelLock(false);
    scroller.refreshPanel();
    credit.hidden = true;
    renderSources(null);
  }

  buttons.forEach((b, i) => b.addEventListener('click', () => select(i)));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && selected >= 0 && !e.target.closest('input')) clear();
  });

  renderSources(null);
  return { clear, select };
};
