/* Sectional Brain Atlas · region picker
   Right-hand panel lists every region found in the plane's UBC slices (once each, in order of
   first appearance).
   - Click a structure to switch it on or off (toggle). Several can be on at once; each gets its own
     colour, shown as a dot in the list and on the slides. Switched-on structures move to the top
     of the list, in the order they were switched on.
   - The "Filter" dropdown switches on every structure of one brain system at once.
   - "Clear" or Esc switches everything off.
   Panel: one structure -> its Commons image and notes; a whole system -> the system's name and image;
   several picked by hand -> "N structures selected" with the image and notes of the last one picked.

   Usage: window.initRegionPicker({ plane: 'coronal', prefix: 'c', scroller, base }) */
window.initRegionPicker = function initRegionPicker({ plane, prefix, scroller, base }) {
  const $ = id => document.getElementById(id);
  const data = (window.UBC_REGIONS || {})[plane];
  const NOTES = window.REGION_NOTES || {};
  const IMAGES = window.REGION_IMAGES || {};
  const CAT_IMAGES = window.CATEGORY_IMAGES || {};
  const list = $('regionList');
  const filterSel = $('regionFilter');
  const clearBtn = $('regionClear');
  const countEl = $('regionCount');
  const credit = $('imageCredit');
  const sourcesEl = $('regionSources');
  if (!data || !list) return { clear() {} };

  const panel = scroller.panel;
  const enc = encodeURIComponent;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* Highlight colours. UBC overlays are teal images, so each colour is a CSS filter that shifts the
     teal to another hue; "dot" is the matching swatch for the list and the part labels. */
  const COLORS = [
    { name: 'teal',   dot: '#2fa9c4', filter: '' },
    { name: 'green',  dot: '#2f9e5a', filter: 'hue-rotate(-40deg) saturate(1.3)' },
    { name: 'pink',   dot: '#d6559f', filter: 'hue-rotate(140deg) saturate(1.9)' },
    { name: 'orange', dot: '#e0842f', filter: 'hue-rotate(-155deg) saturate(2.2)' },
    { name: 'purple', dot: '#8a5cd6', filter: 'hue-rotate(80deg) saturate(1.6)' },
    { name: 'yellow', dot: '#c9a92a', filter: 'hue-rotate(-125deg) saturate(2.1)' },
    { name: 'blue',   dot: '#3b74d6', filter: 'hue-rotate(28deg) saturate(1.4)' },
    { name: 'red',    dot: '#d04a4a', filter: 'hue-rotate(170deg) saturate(2.1)' }
  ];

  const regions = data.regions.map(r => {
    const idx = Object.keys(r.slices).map(Number).sort((a, b) => a - b);
    const parts = [...new Set(Object.values(r.slices).flat().map(e => e.part).filter(Boolean))];
    return { ...r, idx, parts };
  });
  const range = idx => idx.length === 1
    ? `${prefix}${idx[0] + 1}`
    : `${prefix}${idx[0] + 1}–${prefix}${idx[idx.length - 1] + 1}`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  /* ---------- List ---------- */

  countEl.textContent = `Regions · ${regions.length}`;
  list.innerHTML = regions.map((r, i) => `
    <li><button type="button" class="region-item" data-i="${i}" aria-pressed="false">
      <span class="region-dot" aria-hidden="true"></span>
      <span class="region-name">${esc(r.name)}</span>
      <span class="region-range" title="${plural(r.idx.length, 'section')}">${range(r.idx)}</span>
    </button></li>`).join('');
  const buttons = [...list.querySelectorAll('.region-item')];
  const items = buttons.map(b => b.parentElement);

  /* ---------- Filter dropdown ---------- */

  const byName = new Map(regions.map((r, i) => [r.name, i]));
  const categories = (window.REGION_CATEGORIES || [])
    .map(c => ({ name: c.name, members: c.regions.filter(n => byName.has(n)).map(n => byName.get(n)).sort((a, b) => a - b) }))
    .filter(c => c.members.length);
  filterSel.innerHTML = '<option value="">Select a system…</option>' +
    categories.map((c, ci) => `<option value="${ci}">${esc(c.name)} (${c.members.length})</option>`).join('');

  /* ---------- Source cards ---------- */

  const SOURCES = [
    { key: 'w', name: 'Wikipedia', link: r => `https://en.wikipedia.org/wiki/${enc((NOTES[r.name] && NOTES[r.name].wiki || r.name).replace(/ /g, '_'))}`, linkText: 'Open the Wikipedia article' },
    { key: 'r', name: 'Radiopaedia', link: r => `https://radiopaedia.org/search?q=${enc(r.name)}&scope=articles`, linkText: 'Search Radiopaedia' },
    { key: 's', name: 'StatPearls', link: r => `https://www.ncbi.nlm.nih.gov/books/NBK430685/?term=${enc(r.name)}`, linkText: 'Search StatPearls (NCBI Bookshelf)' }
  ];
  const openState = {};
  // r: a region, null (nothing selected) or 'category' (a whole system is selected)
  function renderSources(r) {
    sourcesEl.querySelectorAll('details').forEach(d => { openState[d.dataset.key] = d.open; });
    const isCat = r === 'category';
    const note = r && !isCat && NOTES[r.name];
    sourcesEl.innerHTML = SOURCES.map(src => {
      const text = note ? note[src.key] : '';
      const preview = isCat ? 'Pick a single structure in the list to see its notes.'
        : r ? (text || 'No note yet for this region.') : 'Select a region to see notes.';
      const body = isCat
        ? 'Notes are written per structure. Click one structure in the list above to see its note and source link.'
        : r
        ? `${text ? `<p>${esc(text)}</p>` : ''}<a href="${src.link(r)}" target="_blank" rel="noopener">${src.linkText} ↗</a>`
        : 'Choose a region from the list above. A short note and a link to the source will appear here.';
      return `<details class="source-card" data-key="${src.key}"${openState[src.key] ? ' open' : ''}>
        <summary>${src.name}<span class="source-preview">${esc(preview)}</span></summary>
        <div class="source-body">${body}</div>
      </details>`;
    }).join('');
  }

  function showCredit(img, fallbackText) {
    credit.innerHTML = img
      ? `Image: <a href="${img.page}" target="_blank" rel="noopener">${esc(img.file.replace(/_/g, ' '))}</a> · ${esc(img.artist)} · ${esc(img.license)}`
      : fallbackText;
    credit.hidden = false;
  }

  /* ---------- Image gallery: small ‹ › arrows when a structure has several Commons images ---------- */
  const imageBox = document.querySelector('.info-image');
  const gNav = document.createElement('div');
  gNav.className = 'img-gallery';
  gNav.hidden = true;
  gNav.innerHTML = '<button type="button" class="img-nav" data-d="-1" aria-label="Previous image">‹</button>' +
    '<span class="img-count" aria-live="polite"></span>' +
    '<button type="button" class="img-nav" data-d="1" aria-label="Next image">›</button>';
  if (imageBox) imageBox.appendChild(gNav);
  let gallery = [], gIndex = 0, gKey = null;

  function paintGallery() {
    const img = gallery[gIndex];
    panel.showImage(img.thumb, 'Wikimedia Commons');
    showCredit(img);
    gNav.hidden = gallery.length < 2;
    gNav.querySelector('.img-count').textContent = `${gIndex + 1} / ${gallery.length}`;
  }
  // entry: a REGION_IMAGES / CATEGORY_IMAGES item (or undefined). Returns false when there is no image.
  function showPictures(key, entry, fallbackText) {
    if (!entry) { gallery = []; gKey = null; gNav.hidden = true; showCredit(null, fallbackText); return false; }
    if (key !== gKey) { gallery = entry.gallery || [entry]; gIndex = 0; gKey = key; }   // same structure: keep the picture
    paintGallery();
    return true;
  }
  gNav.addEventListener('click', e => {
    const b = e.target.closest('.img-nav');
    if (!b || gallery.length < 2) return;
    gIndex = (gIndex + Number(b.dataset.d) + gallery.length) % gallery.length;
    paintGallery();
  });

  /* ---------- Selection state ---------- */

  let active = [];        // switched-on structures, in the order they were switched on
  let colorOf = new Map(); // structure index -> COLORS index
  let catIndex = -1;      // the system picked in the dropdown (-1 once the user edits the selection)

  function nextColor() {
    const used = new Set(colorOf.values());
    for (let k = 0; k < COLORS.length; k++) if (!used.has(k)) return k;
    return active.length % COLORS.length;
  }

  function render() {
    // list: switched-on structures first, each with its colour dot
    const on = new Set(active);
    buttons.forEach((b, i) => {
      b.setAttribute('aria-pressed', on.has(i));
      b.querySelector('.region-dot').style.background = on.has(i) ? COLORS[colorOf.get(i)].dot : '';
    });
    [...active, ...items.map((_, i) => i).filter(i => !on.has(i))].forEach(i => list.appendChild(items[i]));
    list.scrollTop = 0;
    clearBtn.hidden = !active.length;
    filterSel.value = catIndex >= 0 ? String(catIndex) : '';

    if (!active.length) {
      scroller.setHighlight(null);
      scroller.setPanelLock(false);
      scroller.refreshPanel();
      credit.hidden = true;
      gNav.hidden = true; gKey = null;
      renderSources(null);
      return;
    }

    // slides: merge every switched-on structure's overlays, each with its own colour and label
    const slices = {};
    const covered = new Set();
    active.forEach(j => {
      const r = regions[j], col = COLORS[colorOf.get(j)];
      Object.entries(r.slices).forEach(([si, entries]) => {
        covered.add(+si);
        (slices[si] = slices[si] || []).push(...entries.map(e => ({
          ...e, filter: col.filter, color: col.dot, region: r.name, label: e.part || (r.parts.length ? r.name : '')
        })));
      });
    });
    scroller.setHighlight({ base, slices, name: '', hasParts: false });
    scroller.setPanelLock(true);

    const idx = [...covered].sort((a, b) => a - b);
    const where = `Highlighted in ${plural(idx.length, 'section')} (${range(idx)})`;

    if (active.length === 1) {                                   // one structure
      const r = regions[active[0]];
      const parts = r.parts.length ? ` · Parts: ${r.parts.join(', ')}` : '';
      panel.setText(r.name, `${where}${parts}`);
      if (!showPictures('r:' + r.name, IMAGES[r.name], 'No Wikimedia Commons image found for this region; showing the current section.')) {
        scroller.refreshPanel();
        panel.setText(r.name, `${where}${parts}`);
      }
      renderSources(r);
    } else if (catIndex >= 0) {                                  // a whole system from the dropdown
      const cat = categories[catIndex];
      panel.setText(`${cat.name} · ${plural(active.length, 'structure')}`, where);
      if (!showPictures('c:' + cat.name, CAT_IMAGES[cat.name], 'No Wikimedia Commons image found for this system; showing the current section.')) scroller.refreshPanel();
      renderSources('category');
    } else {                                                     // several picked by hand
      const last = regions[active[active.length - 1]];
      panel.setText(`${plural(active.length, 'structure')} selected`, `${where} · Notes: ${last.name}`);
      if (!showPictures('r:' + last.name, IMAGES[last.name], `No Wikimedia Commons image found for ${esc(last.name)}; showing the current section.`)) scroller.refreshPanel();
      renderSources(last);
    }
  }

  function toggle(i) {
    catIndex = -1;                                   // the selection no longer equals a system
    if (active.includes(i)) {
      active = active.filter(j => j !== i);
      colorOf.delete(i);
    } else {
      colorOf.set(i, nextColor());
      active.push(i);
    }
    render();
  }

  function selectCategory(ci) {
    catIndex = ci;
    active = [...categories[ci].members];
    colorOf = new Map(active.map((j, k) => [j, k % COLORS.length]));
    render();
  }

  function clear() {
    if (!active.length && catIndex < 0) return;
    active = [];
    colorOf = new Map();
    catIndex = -1;
    render();
  }

  buttons.forEach((b, i) => b.addEventListener('click', () => toggle(i)));
  filterSel.addEventListener('change', () => {
    if (filterSel.value === '') clear(); else selectCategory(+filterSel.value);
  });
  clearBtn.addEventListener('click', clear);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && active.length && !e.target.closest('input, select')) clear();
  });

  render();
  // select(i) kept for other scripts: switch one structure on (alone)
  return { clear, selectCategory, toggle, select: i => { active = []; colorOf = new Map(); toggle(i); } };
};
