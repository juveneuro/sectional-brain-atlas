/* NeuroPathways Lab · shared page behaviour (nav pill, entrance reveals, card spotlight) */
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
