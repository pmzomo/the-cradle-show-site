/* Shared behaviour: mobile menu, scroll reveals and the single-page scroll effects. */
(() => {
  'use strict';

  const root = document.documentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Menu ---------- */
  const nav = document.querySelector('.site-nav');
  const toggle = nav && nav.querySelector('.nav-toggle');

  if (toggle) {
    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    root.classList.add('menu-ready');
    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    nav.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !nav.classList.contains('is-open')) return;
      setOpen(false);
      toggle.focus();
    });
    // Close when focus or a click moves elsewhere, or the layout widens.
    nav.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !nav.contains(event.relatedTarget)) setOpen(false);
    });
    document.addEventListener('click', (event) => {
      if (!nav.contains(event.target) || event.target.closest('a')) setOpen(false);
    });
    matchMedia('(min-width: 1100px)').addEventListener('change', () => setOpen(false));
  }

  /* ---------- Scroll reveals ---------- */
  let waiting = [...document.querySelectorAll('[data-reveal]')];

  if (waiting.length && !reducedMotion.matches) {
    const show = (el) => el.classList.add('is-in');
    let queued = false;

    // Shows everything at or above the fold, including sections jumped past.
    const check = () => {
      queued = false;
      waiting = waiting.filter((el) => {
        if (el.getBoundingClientRect().top > innerHeight * 0.92) return true;
        show(el);
        return false;
      });
    };
    const schedule = () => {
      if (queued || !waiting.length) return;
      queued = true;
      requestAnimationFrame(check);
    };

    check();
    root.classList.add('reveal-ready');
    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    // Keyboard users must never land on invisible content.
    document.addEventListener('focusin', (event) => {
      const hidden = event.target.closest('[data-reveal]:not(.is-in)');
      if (hidden) show(hidden);
    });
    addEventListener('beforeprint', () => waiting.forEach(show));
  }

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) root.classList.remove('reveal-ready');
  });

  /* ---------- Single page: header, current chapter and scroll effects ---------- */
  const home = document.querySelector('.home');
  if (!home) return;
  const $ = (selector) => document.querySelector(selector);
  const header = $('.masthead');
  const bar = $('.progress');
  const chapters = $('.chapters');
  const show = $('#show');
  const host = $('#host');
  const group = $('#group');
  const steps = $('.steps');
  const links = [...document.querySelectorAll('.site-nav a, .site-footer a')];
  // Element, and the share of the screen it travels through before its effect is complete.
  const effects = [[show, 0.9], [$('.soundwave'), 0.75], [$('.portrait'), innerWidth < 600 ? 0.2 : 0.6]];
  const clamp = (n) => Math.min(1, Math.max(0, n));
  // Parallax: [elements, property, travel]. Travel is a share of the height, or pixels if above 1.
  const layers = [
    ['.shot', '--y', 0.065],
    ['.bleed-media', '--y', 0.065],
    ['.opener, .cta', '--y', 0.09],
    ['.profile', '--y', 24],
    ['.dim', '--g', 0.08],
    ['.chapters .section:not(.dim), .bleed, .profile', '--g', 60],
  ].flatMap(([selector, name, travel]) => [...document.querySelectorAll(selector)].map((el) => ({ el, name, travel })));
  let pending = false;

  const written = new WeakMap();
  const set = (el, name, value) => {
    let last = written.get(el);
    if (!last) written.set(el, (last = {}));
    if (last[name] === value) return;
    last[name] = value;
    el.style.setProperty(name, value);
  };

  const update = () => {
    pending = false;
    const vh = innerHeight;
    const y = scrollY;
    const moving = root.classList.contains('motion');

    // 1. Read everything.
    const max = root.scrollHeight - vh;
    const tops = [host.getBoundingClientRect().top, show.getBoundingClientRect().top, group.getBoundingClientRect().top];
    const homeHeight = moving ? home.offsetHeight : 0;
    const cover = moving ? clamp((vh - chapters.getBoundingClientRect().top) / vh) : 0;
    const shown = moving ? effects.map(([el, travel]) => clamp((vh - el.getBoundingClientRect().top) / (vh * travel))) : [];
    const boxes = moving ? layers.map(({ el }) => el.getBoundingClientRect()) : [];
    const line = vh * 0.75;
    const thread = moving ? steps.getBoundingClientRect() : null;
    const lit = moving ? [...steps.children].map((li) => li.getBoundingClientRect().top < line) : [];

    // 2. Then write.
    header.classList.toggle('is-stuck', y > 40);
    set(bar, 'transform', `scaleX(${clamp(y / max).toFixed(3)})`);
    const current = tops[2] < vh * 0.4 ? '#group' : tops[0] < vh * 0.4 ? '#host' : tops[1] < vh * 0.4 ? '#show' : '#top';
    links.forEach((link) => {
      if (link.getAttribute('href') !== current) link.removeAttribute('aria-current');
      else if (!link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location');
    });
    if (!moving) return;

    set(home, '--home-top', `${Math.min(0, vh - homeHeight)}px`);
    set(home, '--cover', cover.toFixed(2));
    home.classList.toggle('is-covered', cover >= 1); // nothing to paint once fully hidden
    effects.forEach(([el], i) => set(el, '--p', shown[i].toFixed(3)));
    const strength = innerWidth < 600 ? 0.25 : 1; // gentle on phones
    layers.forEach(({ el, name, travel }, i) => {
      const box = boxes[i];
      if (box.bottom < -100 || box.top > vh + 100) return;
      // 1 as the element enters from below, -1 as it leaves at the top.
      const at = Math.min(1, Math.max(-1, (box.top + box.height / 2 - vh / 2) / ((vh + box.height) / 2)));
      const reach = travel > 1 ? travel : travel * box.height;
      set(el, name, `${Math.round(-at * reach * strength)}px`);
    });
    set(steps, '--p', clamp((line - thread.top) / thread.height).toFixed(3));
    [...steps.children].forEach((li, i) => li.classList.toggle('is-lit', lit[i]));
  };
  const request = () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(update);
  };

  const setMotion = () => root.classList.toggle('motion', !reducedMotion.matches);
  setMotion();
  reducedMotion.addEventListener('change', () => { setMotion(); request(); });
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  addEventListener('load', request);
  update();
})();
