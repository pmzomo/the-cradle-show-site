/* The GAMMA Group home page: header, menu, reveals and the launch clock. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const bar = $('#bar');
  const progress = $('#progress');
  const menu = $('#menu');
  const toggle = $('.menu-toggle', menu);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  /* Menu */
  const setOpen = (open) => { menu.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); };
  toggle.addEventListener('click', () => setOpen(!menu.classList.contains('is-open')));
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) { setOpen(false); toggle.focus(); } });
  document.addEventListener('click', (e) => { if (!menu.contains(e.target) || e.target.closest('a')) setOpen(false); });
  matchMedia('(min-width: 900px)').addEventListener('change', () => setOpen(false));

  /* Header state and progress bar, one read and one write per frame */
  let queued = false;
  const frame = () => {
    queued = false;
    const y = scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.classList.toggle('is-stuck', y > 30);
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max).toFixed(3) : 0})`;
  };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  frame();

  /* Reveal on scroll */
  const items = [...document.querySelectorAll('.reveal')];
  if (!('IntersectionObserver' in window) || reduced.matches) {
    items.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach((el) => io.observe(el));
    // Anyone who prints or jumps straight to a link still sees everything.
    addEventListener('beforeprint', () => items.forEach((el) => el.classList.add('is-in')));
  }

  /* Current section in the menu */
  const links = [...document.querySelectorAll('#menu-list a[href^="#"]:not(.pill)')];
  if ('IntersectionObserver' in window) {
    const seen = new Map();
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => seen.set(en.target.id, en.isIntersecting ? en.intersectionRatio : 0));
      const top = [...seen].sort((a, b) => b[1] - a[1])[0];
      links.forEach((a) => { if (top && top[1] > 0 && a.getAttribute('href') === `#${top[0]}`) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }, { threshold: [0, 0.25, 0.5, 0.75] });
    ['group', 'companies', 'show', 'leadership'].forEach((id) => { const el = document.getElementById(id); if (el) spy.observe(el); });
  }

  /* Launch clock: midnight, 1 March 2027, East Africa Time */
  const target = Date.parse('2027-03-01T00:00:00+03:00');
  const cells = Object.fromEntries([...document.querySelectorAll('.clock [data-unit]')].map((el) => [el.dataset.unit, el]));
  const two = (n) => String(n).padStart(2, '0');
  const tick = () => {
    const left = Math.max(0, target - Date.now());
    const s = Math.floor(left / 1000);
    const parts = { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24, minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
    for (const k in parts) if (cells[k]) cells[k].textContent = two(parts[k]);
  };
  tick();
  setInterval(tick, 1000);
})();
