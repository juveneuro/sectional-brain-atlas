/* Sectional Brain Atlas · shared page behaviour (nav pill, entrance reveals, card spotlight) */
(() => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Sliding pill behind the active nav link */
  const nav = document.querySelector('nav');
  if (nav) {
    const pill = document.createElement('span');
    pill.className = 'nav-pill';
    nav.prepend(pill);
    nav.classList.add('has-pill');
    const place = el => {
      if (!el) return;
      pill.style.width = `${el.offsetWidth}px`;
      pill.style.transform = `translateX(${el.offsetLeft}px)`;
    };
    const active = nav.querySelector('a.active');
    // first placement without animation
    pill.style.transition = 'none';
    place(active);
    requestAnimationFrame(() => requestAnimationFrame(() => { pill.style.transition = ''; }));
    nav.querySelectorAll('a').forEach(a => {
      a.addEventListener('mouseenter', () => place(a));
      a.addEventListener('focus', () => place(a));
    });
    nav.addEventListener('mouseleave', () => place(active));
    window.addEventListener('resize', () => place(active));
  }

  /* Bottom menu bar on narrow screens (CSS shows it at 1100px and below): the pages that are ready
     (About and "Soon" pages stay in the top menu only, so the bar fits a phone) */
  if (nav) {
    const bar = document.createElement('nav');
    bar.className = 'bottom-nav';
    bar.setAttribute('aria-label', 'Pages');
    bar.innerHTML = [...nav.querySelectorAll('a')]
      .filter(a => !/about\//.test(a.getAttribute('href')) && !/^about/.test(a.textContent.trim().toLowerCase()))
      .filter(a => !a.querySelector('.soon') || a.classList.contains('active'))
      .map(a => {
        const label = [...a.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
        const current = a.classList.contains('active');
        return `<a href="${a.getAttribute('href')}"${current ? ' class="active" aria-current="page"' : ''}>${label}</a>`;
      }).join('');
    document.body.appendChild(bar);
    document.body.classList.add('has-bottom-nav');
  }

  /* Floating page menu in the left margin, shown while the scrolling section is in use
     (the top menu has scrolled away by then). Current page green, others dark grey. */
  const shell = document.querySelector('.scroll-shell');
  if (nav && shell) {
    const side = document.createElement('nav');
    side.className = 'side-nav';
    side.setAttribute('aria-label', 'Pages');
    const links = [...nav.querySelectorAll('a')];
    side.innerHTML = links.map((a, i) => {
      const label = [...a.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
      const current = a.classList.contains('active');
      return `<a href="${a.getAttribute('href')}"${current ? ' class="active" aria-current="page"' : ''}>${label}</a>` +
        (i < links.length - 1 ? '<span class="side-sep" aria-hidden="true"></span>' : '');
    }).join('');
    document.body.appendChild(side);
    document.body.classList.add('has-side-nav');

    let shown = false;
    const update = () => {
      const navGone = nav.getBoundingClientRect().bottom < 0;
      const r = shell.getBoundingClientRect();
      const engaged = r.top < window.innerHeight * 0.5 && r.bottom > window.innerHeight * 0.3;
      const show = navGone && engaged;
      if (show !== shown) {
        shown = show;
        side.classList.toggle('show', show);
        side.inert = !show;          // hidden menu is skipped by keyboard and screen readers
      }
    };
    side.inert = true;
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* Staggered entrance for the hero and cards */
  const revealTargets = document.querySelectorAll(
    '.hero .eyebrow, .hero h1, .hero p, .hero-note, .card, .scroll-shell'
  );
  revealTargets.forEach((el, i) => {
    el.classList.add('reveal');
    el.style.setProperty('--d', Math.min(i, 8));
  });
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealTargets.forEach(el => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });   // threshold 0: very tall blocks must still trigger
    revealTargets.forEach(el => io.observe(el));
  }

  /* Cursor spotlight on home cards */
  document.querySelectorAll('.card').forEach(card => {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });
})();
