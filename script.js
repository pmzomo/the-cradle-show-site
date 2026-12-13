/* ========== Homepage intro ========== */
/*
 * One muted video, at most once a week per visitor. The head script in index.html picks the
 * file for the screen and starts downloading it. It plays only once it has all arrived, so it
 * cannot pause to buffer; if it is not here in time, the animated logo stands in.
 * Links to a section skip it. A tap, a scroll or Escape closes it.
 */

(function initSiteIntro() {
  'use strict';

  const root = document.documentElement;
  const intro = document.querySelector('.site-intro');
  if (!intro) return;
  // Also bypass if this script arrived so late that the CSS failsafe is about to act.
  if (!root.classList.contains('intro-pending') || performance.now() > 3500) {
    intro.remove();
    root.classList.remove('intro-pending');
    return;
  }

  const HOLD = 800;          // logo only: reduced motion and data saver
  const END_HOLD = 1500;     // animated logo end-card after the video, or if it fails
  const STALL_LIMIT = 1000;  // a video that pauses to buffer longer than this is ended
  const IMAGE_LIMIT = 2000;  // longest wait for the logo image itself
  const DEADLINE = 5500;     // a clip not playing this long after page load is dropped
  const GRACE = 1500;        // ...but it always gets at least this long
  const MAX_LENGTH = 16000;  // safety close until a video reports its own length
  const STALL_ROOM = 8000;   // extra time allowed for buffering once it is playing

  const skip = intro.querySelector('.site-intro__skip');
  const behind = [...document.body.children].filter((el) => el !== intro && el.tagName !== 'SCRIPT');
  const poster = intro.querySelector('.site-intro__poster');
  const timers = [];
  let closed = false;

  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  // End card: the emblem is uncovered, glows, a sound wave passes and the name rises.
  // Built from two clipped copies of the logo, lying exactly over the still one.
  function animateLogo() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const at = poster.getBoundingClientRect();
    if (!at.width || !poster.naturalWidth) return; // no image to animate
    const art = document.createElement('div');
    art.className = `site-intro__art ${at.width > at.height ? 'is-wide' : 'is-tall'}`;
    art.setAttribute('aria-hidden', 'true');
    Object.assign(art.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` });
    const bars = Array.from({ length: 41 }, (_, i) => {
      const height = 15 + 85 * Math.abs(Math.sin((Math.PI * (i + 1)) / 42) * Math.sin(i * 0.9));
      return `<i style="height:${height.toFixed(0)}%"></i>`;
    }).join('');
    art.innerHTML = `<span class="art-glow"></span><span class="art-reveal"><img class="art-emblem" alt=""></span><img class="art-name" alt=""><span class="art-wave">${bars}</span>`;
    art.querySelectorAll('img').forEach((img) => { img.src = poster.currentSrc || poster.src; });
    intro.append(art);
    intro.classList.add('is-animating');
  }

  // glide: the film has run its course, so the logo travels to its place in the header.
  function close(glide) {
    if (closed) return;
    closed = true;
    timers.forEach(clearTimeout);
    try { localStorage.setItem('cradleIntroSeen', String(Date.now())); } catch (e) { /* storage unavailable */ }

    const hadFocus = intro.contains(document.activeElement);
    behind.forEach((el) => { el.inert = false; });
    document.removeEventListener('keydown', onKey);
    const video = intro.querySelector('video');
    if (video) video.pause();
    if (hadFocus) document.activeElement.blur(); // Tab starts again from the top of the page

    if (glide === true) { // the animation ends as the still logo, which is what travels
      intro.querySelector('.site-intro__art')?.remove();
      intro.classList.remove('is-animating');
    }
    const home = glide === true && !video && scrollY < 10 && !matchMedia('(prefers-reduced-motion: reduce)').matches
      && document.querySelector('.masthead .logo');
    if (home) {
      const from = poster.getBoundingClientRect();
      const to = home.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      // The stacked (portrait) logo matches the header's height; the wide one matches it exactly.
      const scale = from.width > from.height ? to.width / from.width : to.height / from.height;
      poster.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${scale})`;
      if (from.width <= from.height) poster.style.opacity = '0';
      intro.classList.add('is-gliding');
    } else {
      intro.classList.add('is-leaving');
    }
    setTimeout(() => {
      intro.remove();
      root.classList.remove('intro-pending');
    }, home ? 700 : 460);
  }

  const onKey = (event) => {
    if (['Escape', 'ArrowDown', 'PageDown', 'End'].includes(event.key)) close();
  };

  // The hold is timed from when the logo can actually be seen, not from page load.
  let logoAt = 0;
  const logoReady = new Promise((resolve) => {
    const ready = () => { logoAt = logoAt || performance.now(); resolve(); };
    if (poster.complete) ready();
    else {
      poster.addEventListener('load', ready, { once: true });
      poster.addEventListener('error', ready, { once: true });
      later(ready, IMAGE_LIMIT);
    }
  });
  const closeAfterHold = () => logoReady.then(() => {
    if (!closed) later(close, Math.max(0, HOLD - (performance.now() - logoAt)));
  });

  // The logo poster, uncovered, is the end-card: every video run finishes on it.
  let ending = false;
  function endCard() {
    if (closed || ending) return;
    ending = true;
    const video = intro.querySelector('video');
    if (video) {
      video.pause();
      video.classList.add('is-leaving'); // fades out over the logo
      later(() => video.remove(), 320);
    }
    logoReady.then(() => {
      if (closed) return;
      root.classList.remove('intro-film');
      animateLogo();
      later(() => close(true), END_HOLD);
    });
  }

  intro.classList.add('is-running');
  behind.forEach((el) => { el.inert = true; });
  intro.addEventListener('click', close); // the Skip button and everywhere else
  intro.addEventListener('wheel', close, { passive: true });
  intro.addEventListener('touchmove', close, { passive: true });
  document.addEventListener('keydown', onKey);
  skip.focus({ preventScroll: true });
  let ceiling = setTimeout(endCard, MAX_LENGTH);
  timers.push(ceiling);

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saving = Boolean(navigator.connection && navigator.connection.saveData);
  const clip = window.cradleClip;
  if (!clip || calm || saving) {
    closeAfterHold();
    return;
  }

  // The video element is created only when it is actually going to play.
  const video = document.createElement('video');
  video.className = 'site-intro__video';
  video.muted = true;
  video.defaultMuted = true;
  video.autoplay = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.disablePictureInPicture = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-hidden', 'true');
  video.tabIndex = -1;

  let failed = false;
  const fail = () => {
    if (failed || closed) return;
    failed = true;
    if (clip.stop) clip.stop();
    video.removeAttribute('src');
    video.load(); // stop downloading
    video.remove();
    endCard();
  };

  // The show's name stays in the corner while the film runs.
  const mark = document.createElement('img');
  mark.className = 'site-intro__mark';
  mark.src = 'Assets/web/final-logo-horizontal-transparent.webp';
  mark.alt = '';
  intro.append(mark);

  // Thin line showing how much of the film is left.
  const progress = document.createElement('div');
  progress.className = 'site-intro__progress';
  progress.setAttribute('aria-hidden', 'true');
  intro.append(progress);

  let stall = 0;
  video.addEventListener('waiting', () => {
    if (!video.classList.contains('is-playing')) return;
    stall = setTimeout(endCard, STALL_LIMIT);
    timers.push(stall);
  });
  video.addEventListener('timeupdate', () => {
    if (video.duration) progress.style.transform = `scaleX(${video.currentTime / video.duration})`;
  });
  video.addEventListener('playing', () => clearTimeout(stall));

  video.addEventListener('playing', () => {
    video.classList.add('is-playing');
    // Allow the whole clip to run, however late it started.
    clearTimeout(ceiling);
    const length = Number.isFinite(video.duration) ? video.duration * 1000 : MAX_LENGTH;
    ceiling = setTimeout(endCard, length + STALL_ROOM);
    timers.push(ceiling);
  }, { once: true });
  video.addEventListener('ended', endCard);
  video.addEventListener('error', fail);
  later(() => { if (!video.classList.contains('is-playing')) fail(); }, Math.max(GRACE, DEADLINE - performance.now()));
  intro.insertBefore(video, skip);
  const start = (src) => {
    if (failed || closed || ending) return;
    video.src = src;
    video.load();
    video.play().catch(fail); // autoplay blocked
  };
  // Opened straight from a folder there is no download step: play the file itself.
  if (clip.data) clip.data.then((blob) => start(URL.createObjectURL(blob)), () => start(clip.file));
  else start(clip.file);
})();

(() => {
  'use strict';

  const LAUNCH = Date.parse('2027-03-01T00:00:00+03:00'); // East Africa Time

  const $ = (selector) => document.querySelector(selector);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

  /* ---------- Countdown ---------- */
  const countdown = $('.countdown');
  const begun = $('.begun');
  const textEl = $('#countdown-text');
  const liveEl = $('#countdown-live');
  const boards = Object.fromEntries(
    [...document.querySelectorAll('[data-unit]')].map((el) => [el.dataset.unit, el]),
  );
  const ANNOUNCE_EVERY = 10 * 60 * 1000;
  let lastAnnounced = Date.now();
  let timer;

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  /* Split-flap digit: static top and bottom halves plus two animated flaps. */
  const HALVES = ['half-top', 'half-bottom', 'half-top flap', 'half-bottom flap'];

  function createDigit() {
    const el = document.createElement('span');
    el.className = 'digit';
    el.innerHTML = HALVES.map((name) => `<span class="half ${name}"><span></span></span>`).join('');
    el.faces = [...el.querySelectorAll('.half > span')];
    el.addEventListener('animationend', (event) => {
      if (!event.target.matches('.flap.half-bottom')) return;
      el.faces[1].textContent = el.value;
      el.classList.remove('is-flipping');
    });
    return el;
  }

  function setDigit(el, next) {
    const previous = el.value;
    if (previous === next) return;
    el.value = next;
    const [top, bottom, flapTop, flapBottom] = el.faces;
    el.classList.remove('is-flipping');

    // First paint, reduced motion and background tabs change without a flip.
    if (previous === undefined || reducedMotion.matches || document.hidden) {
      el.faces.forEach((face) => { face.textContent = next; });
      return;
    }

    top.textContent = next;       // revealed as the old top flap falls
    bottom.textContent = previous; // covered as the new bottom flap lands
    flapTop.textContent = previous;
    flapBottom.textContent = next;
    void el.offsetWidth;          // restart the CSS animation
    el.classList.add('is-flipping');
  }

  function setBoard(board, text) {
    while (board.children.length < text.length) board.append(createDigit());
    while (board.children.length > text.length) board.lastElementChild.remove();
    [...text].forEach((char, i) => setDigit(board.children[i], char));
  }

  function tick() {
    clearTimeout(timer);
    const now = Date.now();
    const left = LAUNCH - now;

    if (left <= 0) {
      countdown.hidden = true;
      begun.hidden = false;
      $('.launch-date').hidden = true;
      textEl.textContent = '';
      textEl.hidden = true;
      liveEl.textContent = 'The conversation has begun.';
      return;
    }

    const total = Math.floor(left / 1000);
    const parts = {
      days: Math.floor(total / 86400),
      hours: Math.floor(total / 3600) % 24,
      minutes: Math.floor(total / 60) % 60,
      seconds: total % 60,
    };
    for (const [unit, value] of Object.entries(parts)) {
      setBoard(boards[unit], String(value).padStart(2, '0'));
    }

    // Readable on demand; changes only when the minute does.
    const sentence = `${plural(parts.days, 'day')}, ${plural(parts.hours, 'hour')} and ${plural(parts.minutes, 'minute')} until The Cradle Show launches on March 1, 2027, East Africa Time.`;
    if (textEl.textContent !== sentence) textEl.textContent = sentence;

    // Spoken announcements are throttled.
    if (now - lastAnnounced >= ANNOUNCE_EVERY) {
      liveEl.textContent = sentence;
      lastAnnounced = now;
    }

    // Fire just after the next whole second, so the display never stalls or skips.
    timer = setTimeout(tick, (left % 1000) + 15);
  }

  tick();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && begun.hidden) tick();
  });

  /* ---------- Waveform ---------- */
  const svg = $('.waveform');
  const BARS = matchMedia('(max-width: 600px)').matches ? 56 : 112;
  const bars = [];

  for (let i = 0; i < BARS; i++) {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    const step = 1000 / BARS;
    rect.setAttribute('x', (i * step + step * 0.35).toFixed(2));
    rect.setAttribute('y', '0');
    rect.setAttribute('width', (step * 0.28).toFixed(2));
    rect.setAttribute('height', '120');
    svg.appendChild(rect);
    bars.push(rect);
  }

  // Speech-like shape: syllables and pauses riding on a few fast ripples.
  function level(i, t) {
    const x = i / (BARS - 1);
    const envelope = 0.3 + 0.7 * Math.sin(Math.PI * x);
    const phrase = Math.max(0, Math.sin(t * 0.9) + 0.65);
    const syllable = 0.55 + 0.45 * Math.sin(t * 4.3 + x * 9);
    const ripple = Math.abs(Math.sin(i * 0.61 + t * 3.1) * Math.sin(i * 0.23 - t * 1.7));
    return 0.035 + envelope * ripple * syllable * Math.max(0.18, Math.min(1, phrase)) * 0.9;
  }

  const draw = (t) => bars.forEach((bar, i) => {
    bar.style.transform = `scaleY(${level(i, t).toFixed(3)})`;
  });

  let frame = 0;
  let previous = 0;
  function animate(ms) {
    if (ms - previous > 33 && scrollY < innerHeight && !document.documentElement.classList.contains('intro-pending')) {
      draw(ms / 1000);
      previous = ms;
    }
    frame = requestAnimationFrame(animate);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) {
      draw(0.4); // a still waveform
      resetPointer();
    } else {
      frame = requestAnimationFrame(animate);
    }
  }

  /* ---------- Pointer parallax and light ---------- */
  const rig = $('.rig');
  const light = $('.pointer-light');

  function resetPointer() {
    rig.style.removeProperty('--px');
    rig.style.removeProperty('--py');
    light.classList.remove('is-on');
  }

  addEventListener('pointermove', (event) => {
    if (reducedMotion.matches || !finePointer.matches || event.pointerType === 'touch') return;
    const dx = event.clientX / innerWidth - 0.5; // -0.5 … 0.5
    const dy = event.clientY / innerHeight - 0.5;
    rig.style.setProperty('--px', `${(dx * 16).toFixed(1)}px`); // max 8px
    rig.style.setProperty('--py', `${(dy * 10).toFixed(1)}px`); // max 5px
    light.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
    light.classList.add('is-on');
  }, { passive: true });

  document.documentElement.addEventListener('pointerleave', resetPointer);
  reducedMotion.addEventListener('change', syncMotion);
  syncMotion();
})();
