/* Sectional Brain Atlas · Quiz
   A structure is highlighted on a UBC section; pick its name from five options (A–E).
   Easy -> Medium -> Hard, 5 questions each. In every level the correct answer sits once at each of A–E.
   Finishing Hard once is remembered in this browser (localStorage) and unlocks choosing any level. */
(() => {
  const root = document.getElementById('quiz');
  if (!root || !window.UBC_REGIONS || !window.QUIZ_POOL) return;

  const LEVELS = ['easy', 'medium', 'hard'];
  const LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  const PER_LEVEL = 5;
  const KEYS = ['A', 'B', 'C', 'D', 'E'];
  const PLANES = {
    coronal: { name: 'Coronal', prefix: 'c', base: 'https://www.neuroanatomy.ca/coronalviewer/images/coronal_slices/' },
    horizontal: { name: 'Horizontal', prefix: 'h', base: 'https://www.neuroanatomy.ca/horizontalviewer/images/horizontal_slices/' }
  };

  /* ---------- Saved progress (this browser only) ---------- */
  const STORE = 'sba-quiz-v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const save = s => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch {} };
  let saved = load();

  /* ---------- Where each structure appears ---------- */
  const occ = {};   // name -> [{ plane, slice, count, entries }]
  Object.keys(PLANES).forEach(plane => {
    const P = window.UBC_REGIONS[plane];
    if (!P) return;
    PLANES[plane].count = P.count;
    P.regions.forEach(r => Object.keys(r.slices).forEach(k => {
      (occ[r.name] = occ[r.name] || []).push({ plane, slice: +k, entries: r.slices[k] });
    }));
  });
  const pool = {};
  LEVELS.forEach(l => { pool[l] = (window.QUIZ_POOL[l] || []).filter(n => occ[n]); });
  const levelOf = {};
  LEVELS.forEach(l => pool[l].forEach(n => { levelOf[n] = l; }));
  const confusable = (a, b) => (window.QUIZ_POOL.confusable || []).some(g => g.includes(a) && g.includes(b));

  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const area = o => o.entries.reduce((s, e) => s + (e.box ? e.box.w * e.box.h : 0), 0);

  /* ---------- Questions ---------- */
  function makeQuestion(level, target, correctAt) {
    // section: for small structures prefer the sections where they are largest
    let list = occ[target];
    if (list.every(o => area(o) > 0) && list.length > 2) {
      list = list.slice().sort((a, b) => area(b) - area(a)).slice(0, Math.ceil(list.length / 2));
    }
    const o = pick(list);
    // wrong options: same level first (structures from the same plane first), never a confusable one
    const ok = n => n !== target && !confusable(n, target);
    const samePlane = n => occ[n].some(x => x.plane === o.plane);
    const near = level === 'easy' ? ['medium'] : level === 'hard' ? ['medium'] : ['easy', 'hard'];
    let cands = shuffle(pool[level].filter(ok)).sort((a, b) => samePlane(b) - samePlane(a));
    near.forEach(l => { cands = cands.concat(shuffle(pool[l].filter(ok))); });
    const wrong = [];
    for (const n of cands) { if (wrong.length === 4) break; if (!wrong.includes(n)) wrong.push(n); }
    const options = shuffle(wrong);
    options.splice(correctAt, 0, target);
    return { level, target, options, correctAt, plane: o.plane, slice: o.slice, entries: o.entries, answer: null };
  }

  function makeLevel(level) {
    const targets = shuffle(pool[level]).slice(0, PER_LEVEL);
    const spots = shuffle([0, 1, 2, 3, 4]);           // correct answer once at each of A–E
    const qs = targets.map((t, i) => makeQuestion(level, t, spots[i]));
    preloadInOrder(qs);
    return qs;
  }

  const brainSrc = q => { const P = PLANES[q.plane]; return `${P.base}${P.prefix}${q.slice + 1}/${P.prefix}${q.slice + 1}brain.png`; };
  const ovlSrc = (q, e) => PLANES[q.plane].base + e.src;
  // The UBC server can be slow with highlight images, so fetch the questions one after another
  // (question 1 first) instead of all at once.
  const loadImg = src => new Promise(res => { const i = new Image(); i.onload = i.onerror = () => res(); i.src = src; });
  async function preloadInOrder(qs) {
    for (const q of qs) await Promise.all([brainSrc(q), ...q.entries.map(e => ovlSrc(q, e))].map(loadImg));
  }

  /* ---------- State ---------- */
  let run = null;   // { levels: [...], li, qs, qi, results: { easy: [q...] } }

  function start(levels) {
    run = { levels, li: 0, qi: 0, qs: makeLevel(levels[0]), results: {} };
    showQuestion();
  }

  /* ---------- Rendering ---------- */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function figure(q, small) {
    const rings = q.entries.filter(e => e.box && e.box.w * e.box.h < 0.004).map(e => {
      const cx = (e.box.x + e.box.w / 2) * 100, cy = (e.box.y + e.box.h / 2) * 100;
      const d = Math.max(e.box.w, e.box.h) * 100 + 6;
      return `<span class="q-ring" style="left:${cx.toFixed(2)}%;top:${cy.toFixed(2)}%;width:${d.toFixed(2)}%"></span>`;
    }).join('');
    return `<div class="q-img${small ? ' small' : ' loading'}">
        <span class="q-loading" aria-hidden="true">Loading highlight…</span>
        <img class="q-brain" src="${brainSrc(q)}" alt="${PLANES[q.plane].name} brain section ${q.slice + 1}">
        ${q.entries.map(e => `<img class="q-ovl" src="${ovlSrc(q, e)}" alt="">`).join('')}
        ${rings}
      </div>`;
  }

  function topBar() {
    const total = run.levels.length * PER_LEVEL;
    const done = run.li * PER_LEVEL + run.qi + (run.qs[run.qi] && run.qs[run.qi].answer !== null ? 1 : 0);
    const level = run.levels[run.li];
    const right = run.qs.filter(q => q.answer === q.correctAt).length;
    return `<div class="q-top">
        <span class="q-level lv-${level}">${LABEL[level]}</span>
        <span class="q-count">Question <b>${run.qi + 1}</b> / ${PER_LEVEL}</span>
        <span class="q-right" title="Correct in this level">✓ ${right}</span>
      </div>
      <div class="q-progress" aria-hidden="true"><span style="width:${(done / total * 100).toFixed(1)}%"></span></div>`;
  }

  function showQuestion() {
    const q = run.qs[run.qi];
    root.innerHTML = `<article class="quiz-card q-card">
        ${topBar()}
        <div class="q-grid">
          <figure class="q-figure">
            ${figure(q)}
            <figcaption>${PLANES[q.plane].name} section ${q.slice + 1} / ${PLANES[q.plane].count}</figcaption>
          </figure>
          <div class="q-body">
            <h2 class="q-prompt">Which structure is highlighted?</h2>
            <ol class="q-options">
              ${q.options.map((n, i) => `<li><button type="button" class="q-opt" data-i="${i}"><span class="q-key">${KEYS[i]}</span><span class="q-name">${esc(n)}</span></button></li>`).join('')}
            </ol>
            <div class="q-feedback" role="status"></div>
            <div class="q-actions"><button type="button" class="btn primary q-next" hidden>Next →</button></div>
          </div>
        </div>
      </article>`;
    const card = root.querySelector('.q-card');
    const box = card.querySelector('.q-img');
    const opts = [...card.querySelectorAll('.q-opt')];
    // options stay locked until the section and its highlight are on screen
    opts.forEach(b => { b.disabled = true; });
    card.querySelector('.q-options').setAttribute('aria-busy', 'true');
    const imgs = [...box.querySelectorAll('img')];
    const ready = () => {
      if (!imgs.every(i => i.complete && i.naturalWidth > 0) || run.qs[run.qi] !== q || q.answer !== null) return;
      box.classList.remove('loading');
      opts.forEach(b => { b.disabled = false; });
      card.querySelector('.q-options').removeAttribute('aria-busy');
    };
    imgs.forEach(img => {
      img.addEventListener('load', ready);
      // retry once if the server drops the request; after that offer another structure
      img.addEventListener('error', () => {
        if (!img.dataset.retry) { img.dataset.retry = 1; img.src = img.src.split('?')[0] + '?r=1'; return; }
        box.classList.remove('loading');
        box.classList.add('failed');
        card.querySelector('.q-feedback').innerHTML = '<button type="button" class="btn q-swap">Image did not load · try another structure</button>';
        card.querySelector('.q-swap').addEventListener('click', swapQuestion);
      });
    });
    ready();
    opts.forEach(b => b.addEventListener('click', () => answer(+b.dataset.i)));
    card.querySelector('.q-next').addEventListener('click', next);
    const top = root.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * 0.6) root.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  // replace the current question (image failed) with another structure, answer kept at the same letter
  function swapQuestion() {
    const q = run.qs[run.qi];
    const used = run.qs.map(x => x.target);
    const left = pool[q.level].filter(n => !used.includes(n));
    if (!left.length) return;
    run.qs[run.qi] = makeQuestion(q.level, pick(left), q.correctAt);
    showQuestion();
  }

  function answer(i) {
    const q = run.qs[run.qi];
    if (q.answer !== null || root.querySelector('.q-options[aria-busy]')) return;   // still loading
    q.answer = i;
    const right = i === q.correctAt;
    root.querySelectorAll('.q-opt').forEach((b, j) => {
      b.disabled = true;
      if (j === q.correctAt) b.classList.add('is-correct');
      else if (j === i) b.classList.add('is-wrong');
      else b.classList.add('is-dim');
    });
    const fb = root.querySelector('.q-feedback');
    fb.className = 'q-feedback ' + (right ? 'good' : 'bad');
    fb.innerHTML = right ? `<b>Correct.</b> ${esc(q.target)}` : `<b>Not quite.</b> It is the <b>${esc(q.target)}</b>.`;
    const tb = root.querySelector('.q-card');     // refresh the progress bar and score
    tb.querySelector('.q-top').remove(); tb.querySelector('.q-progress').remove();
    tb.insertAdjacentHTML('afterbegin', topBar());
    const nx = root.querySelector('.q-next');
    const lastQ = run.qi === PER_LEVEL - 1;
    nx.textContent = lastQ ? 'See results →' : 'Next →';
    nx.hidden = false;
    nx.focus({ preventScroll: true });
    if (nx.getBoundingClientRect().bottom > window.innerHeight - 70) nx.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }

  function next() {
    if (run.qi < PER_LEVEL - 1) { run.qi++; showQuestion(); return; }
    const level = run.levels[run.li];
    run.results[level] = run.qs;
    const score = run.qs.filter(q => q.answer === q.correctAt).length;
    saved.best = saved.best || {};
    saved.best[level] = Math.max(saved.best[level] || 0, score);
    let justUnlocked = false;
    if (level === 'hard' && !saved.unlocked) { saved.unlocked = true; justUnlocked = true; }
    save(saved);
    if (run.li < run.levels.length - 1) showLevelDone(level, score);
    else showFinal(justUnlocked);
  }

  function missedList(qs) {
    const miss = qs.filter(q => q.answer !== q.correctAt);
    if (!miss.length) return '<p class="q-perfect">All correct.</p>';
    return `<ul class="q-review">${miss.map(q => `<li>
        ${figure(q, true)}
        <div><span class="q-rev-level lv-${q.level}">${LABEL[q.level]}</span>
          <b>${esc(q.target)}</b>
          <span class="q-rev-yours">Your answer: ${esc(q.options[q.answer])}</span>
          <span class="q-rev-where">${PLANES[q.plane].name} section ${q.slice + 1}</span></div>
      </li>`).join('')}</ul>`;
  }

  function showLevelDone(level, score) {
    const nextLevel = run.levels[run.li + 1];
    root.innerHTML = `<article class="quiz-card q-done">
        <div class="q-top"><span class="q-level lv-${level}">${LABEL[level]}</span><span class="q-count">Level complete</span></div>
        <div class="q-score-big"><b>${score}</b> / ${PER_LEVEL}</div>
        <p class="q-sub">${score === PER_LEVEL ? 'Perfect level.' : 'Missed structures are listed below.'}</p>
        ${score < PER_LEVEL ? missedList(run.qs) : ''}
        <div class="q-actions"><button type="button" class="btn primary q-go">Continue to ${LABEL[nextLevel]} →</button></div>
      </article>`;
    root.querySelector('.q-go').addEventListener('click', () => {
      run.li++; run.qi = 0; run.qs = makeLevel(run.levels[run.li]); showQuestion();
    });
    root.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function showFinal(justUnlocked) {
    const all = run.levels.flatMap(l => run.results[l]);
    const total = all.filter(q => q.answer === q.correctAt).length;
    const per = run.levels.map(l => `<span class="q-chip lv-${l}">${LABEL[l]} <b>${run.results[l].filter(q => q.answer === q.correctAt).length}</b>/${PER_LEVEL}</span>`).join('');
    root.innerHTML = `<article class="quiz-card q-done">
        <div class="q-top"><span class="q-count">${run.levels.length > 1 ? 'Quiz complete' : LABEL[run.levels[0]] + ' complete'}</span></div>
        <div class="q-score-big"><b>${total}</b> / ${all.length}</div>
        <div class="q-chips">${per}</div>
        ${justUnlocked ? '<p class="q-unlock">🔓 Level select unlocked. You can now start at any level.</p>' : ''}
        ${missedList(all)}
        <div class="q-actions">
          <button type="button" class="btn primary q-again">Play again (Easy → Hard)</button>
        </div>
        ${saved.unlocked ? levelPicker() : ''}
      </article>`;
    bindStart();
    root.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function levelPicker() {
    return `<div class="q-levels">
        <span class="q-levels-label">Choose a level</span>
        ${LEVELS.map(l => `<button type="button" class="q-level-btn lv-${l}" data-level="${l}">${LABEL[l]}<small>${saved.best && saved.best[l] !== undefined ? 'Best ' + saved.best[l] + '/' + PER_LEVEL : '5 questions'}</small></button>`).join('')}
      </div>`;
  }

  function showStart() {
    const unlocked = !!saved.unlocked;
    root.innerHTML = `<article class="quiz-card q-start">
        <h2>Name the highlighted structure</h2>
        <ol class="q-steps">
          ${LEVELS.map(l => `<li class="lv-${l}"><b>${LABEL[l]}</b><span>${{ easy: 'Cortex and large landmarks', medium: 'Deep nuclei, ventricles, limbic structures', hard: 'Small and less familiar structures' }[l]}</span></li>`).join('')}
        </ol>
        <p class="q-sub">5 questions per level, 5 options each. Answer five, and the next level starts.</p>
        <div class="q-actions"><button type="button" class="btn primary q-again">Start (Easy → Hard)</button></div>
        ${unlocked ? levelPicker() : '<p class="q-lock">🔒 Finish the Hard level once to choose any level directly.</p>'}
      </article>`;
    bindStart();
  }

  function bindStart() {
    const again = root.querySelector('.q-again');
    if (again) again.addEventListener('click', () => start(LEVELS));
    root.querySelectorAll('.q-level-btn').forEach(b => b.addEventListener('click', () => start([b.dataset.level])));
  }

  // keyboard: A–E or 1–5 to answer, Enter for next
  document.addEventListener('keydown', e => {
    if (!run || e.metaKey || e.ctrlKey || e.altKey || /input|select|textarea/i.test(e.target.tagName)) return;
    const q = run.qs[run.qi];
    if (!root.querySelector('.q-card') || !q) return;
    const k = e.key.toUpperCase();
    let i = KEYS.indexOf(k);
    if (i < 0 && /^[1-5]$/.test(k)) i = +k - 1;
    if (i >= 0 && q.answer === null) { e.preventDefault(); answer(i); }
    else if ((e.key === 'Enter' || e.key === 'ArrowRight') && q.answer !== null && document.activeElement?.classList.contains('q-next') === false) { e.preventDefault(); next(); }
  });

  showStart();
})();
