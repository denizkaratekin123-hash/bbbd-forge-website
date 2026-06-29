/* ============================================================
   BBBD × THE FORGE — motion + interaction
   Lenis (smooth scroll) · GSAP/ScrollTrigger (reveals, pins,
   scrubs) · SplitText (word reveals) · vanilla cursor/particles
   ============================================================ */
(function () {
  'use strict';

  const RM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TOUCH = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  const STATIC = new URLSearchParams(location.search).has('static');
  const NOMO = RM || STATIC; // "no motion": render final state, skip entrances
  document.documentElement.classList.add('js');
  if (STATIC) document.documentElement.classList.add('static-preview');

  gsap.registerPlugin(ScrollTrigger, SplitText);

  /* --------------------------------------------------------
     LENIS smooth scroll  ←→  GSAP ticker
  -------------------------------------------------------- */
  let lenis = null;
  if (!RM) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.documentElement.classList.add('lenis');
    document.addEventListener('visibilitychange', () => {
      document.hidden ? lenis.stop() : lenis.start();
    });
  }

  // anchor smooth-scroll through Lenis (with native fallback)
  function scrollTo(target, offset = 0) {
    const el = typeof target === 'string' ? $(target) : target;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset, duration: 1.1 });
    else el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth' });
  }
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2 || !$(id)) return;
      e.preventDefault();
      const tab = a.getAttribute('data-tab-target');
      if (tab) activateTab(tab);
      scrollTo(id);
      closeTray();
    });
  });

  /* --------------------------------------------------------
     CUSTOM CURSOR + magnetic buttons
  -------------------------------------------------------- */
  if (!RM && !TOUCH) {
    const dot = $('[data-cursor]');
    const ring = $('[data-cursor-ring]');
    document.body.classList.add('has-cursor');
    let mx = -100, my = -100, rx = -100, ry = -100;
    window.addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate3d(${mx - 4}px, ${my - 4}px, 0)`;
    }, { passive: true });
    const ringLoop = () => {
      rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
      ring.style.setProperty('--rx', (rx - 22) + 'px');
      ring.style.setProperty('--ry', (ry - 22) + 'px');
      requestAnimationFrame(ringLoop);
    };
    requestAnimationFrame(ringLoop);
    const grow = '[data-magnetic], a, button, .tab, .ev';
    document.addEventListener('pointerover', (e) => {
      if (e.target.closest(grow)) ring.classList.add('is-active');
    });
    document.addEventListener('pointerout', (e) => {
      if (e.target.closest(grow) && !e.relatedTarget?.closest(grow)) ring.classList.remove('is-active');
    });

    // magnetic pull
    $$('[data-magnetic]').forEach((btn) => {
      const R = 80, MAX = 8;
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < R + Math.max(r.width, r.height) / 2) {
          gsap.to(btn, { x: gsap.utils.clamp(-MAX, MAX, dx * 0.3), y: gsap.utils.clamp(-MAX, MAX, dy * 0.3), duration: 0.4, ease: 'power3.out' });
        }
      });
      btn.addEventListener('pointerleave', () => gsap.to(btn, { x: 0, y: 0, duration: 0.5, ease: 'power3.out' }));
    });
  }

  /* --------------------------------------------------------
     EMBER DRIFT PARTICLES (rAF, atmospheric)
  -------------------------------------------------------- */
  if (!RM) {
    const field = $('[data-ember-field]');
    const COUNT = window.innerWidth < 700 ? 5 : 8;
    const parts = [];
    for (let i = 0; i < COUNT; i++) {
      const p = document.createElement('span');
      p.className = 'ember-particle';
      field.appendChild(p);
      parts.push(resetParticle(p, true));
    }
    function resetParticle(el, initial) {
      const o = {
        el,
        x: Math.random() * window.innerWidth,
        y: window.innerHeight + Math.random() * 200,
        vy: 0.25 + Math.random() * 0.5,
        drift: (Math.random() - 0.5) * 0.4,
        life: 0,
        ttl: 420 + Math.random() * 480,
        size: 2 + Math.random() * 2,
        maxO: 0.15 + Math.random() * 0.35,
      };
      if (initial) o.y = Math.random() * window.innerHeight;
      el.style.width = el.style.height = o.size + 'px';
      return o;
    }
    let raf;
    const tick = () => {
      for (const p of parts) {
        p.y -= p.vy; p.x += p.drift; p.life++;
        const t = p.life / p.ttl;
        const op = Math.sin(Math.min(t, 1) * Math.PI) * p.maxO;
        p.el.style.opacity = op;
        p.el.style.transform = `translate3d(${p.x}px, ${-(window.innerHeight - p.y)}px, 0)`;
        if (p.y < -30 || p.life > p.ttl) Object.assign(p, resetParticle(p.el, false));
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelAnimationFrame(raf); else tick();
    });
  }

  /* --------------------------------------------------------
     SCROLL PROGRESS RAIL
  -------------------------------------------------------- */
  const railFill = $('[data-rail-fill]');
  if (railFill) {
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (self) => { railFill.style.transform = `scaleY(${self.progress})`; },
    });
  }

  /* --------------------------------------------------------
     NAV — tint on scroll, mobile tray
  -------------------------------------------------------- */
  const nav = $('[data-nav]');
  ScrollTrigger.create({
    start: 'top -80', end: 'max',
    onToggle: (self) => nav.classList.toggle('is-tinted', self.isActive),
  });
  const burger = $('[data-nav-burger]');
  const tray = $('[data-nav-tray]');
  function closeTray() {
    tray.classList.remove('is-open'); tray.setAttribute('aria-hidden', 'true');
    burger.setAttribute('aria-expanded', 'false');
    if (lenis) lenis.start();
  }
  burger?.addEventListener('click', () => {
    const open = tray.classList.toggle('is-open');
    tray.setAttribute('aria-hidden', String(!open));
    burger.setAttribute('aria-expanded', String(open));
    if (lenis) open ? lenis.stop() : lenis.start();
  });
  $$('[data-tray-link]').forEach((l) => l.addEventListener('click', closeTray));

  /* --------------------------------------------------------
     LOADER  →  reveal hero
  -------------------------------------------------------- */
  const loader = $('[data-loader]');
  let heroStarted = false;

  function startHero() {
    if (heroStarted) return; heroStarted = true;
    initHeroVideo();
    if (NOMO) { gsap.set('.hero__title, .hero__title .word, .hero__sub, .hero__cta, .hero__micro, .hero__eyebrow', { clearProps: 'all', opacity: 1 }); return; }

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    const title = $('.hero__title');
    if (title && !title.dataset.split) {
      const split = new SplitText(title, { type: 'lines,words', linesClass: 'line' });
      gsap.set(title, { opacity: 1 });
      tl.from(split.words, { yPercent: 120, opacity: 0, duration: 0.9, stagger: 0.06 }, 0);
    }
    tl.from('.hero__sub', { y: 24, opacity: 0, duration: 0.8 }, 0.35)
      .from('.hero__cta', { y: 24, opacity: 0, duration: 0.8 }, 0.5)
      .from('.hero__micro', { y: 16, opacity: 0, duration: 0.7 }, 0.65)
      .from('.hero__eyebrow', { y: 16, opacity: 0, duration: 0.7 }, 0.2);
  }

  function runLoader() {
    if (!loader) { startHero(); document.body.classList.add('is-ready'); return; }
    if (STATIC) { loader.remove(); document.body.classList.add('is-ready'); startHero(); return; }
    const bbbd = $('[data-loader-bbbd]');
    const forge = $('[data-loader-forge]');
    const merged = $('[data-loader-merged]');
    const flash = $('[data-loader-flash]');
    const tagDone = () => { loader.classList.add('is-done'); document.body.classList.add('is-ready'); startHero(); };

    if (RM) {
      gsap.set([bbbd, forge], { opacity: 0 });
      gsap.set(merged, { opacity: 1 });
      gsap.delayedCall(0.5, () => gsap.to(loader, { autoAlpha: 0, duration: 0.3, onComplete: () => { loader.remove(); tagDone(); } }));
      return;
    }

    gsap.set(bbbd, { xPercent: -260, opacity: 0 });
    gsap.set(forge, { xPercent: 260, opacity: 0 });
    const tl = gsap.timeline({ onComplete: () => { loader.remove(); tagDone(); } });
    tl.to({}, { duration: 0.4 })
      .to(bbbd, { xPercent: -65, opacity: 1, duration: 0.7, ease: 'power3.out' }, 0.4)
      .to(forge, { xPercent: 65, opacity: 1, duration: 0.7, ease: 'power3.out' }, 0.4)
      .to([bbbd, forge], { xPercent: 0, duration: 0.5, ease: 'power2.inOut' }, 1.4)
      // impact
      .set(flash, { opacity: 1, scale: 0 }, 1.85)
      .to(flash, { scale: 26, opacity: 0, duration: 0.7, ease: 'power3.out' }, 1.85)
      .to('.loader__stage', { x: '+=4', duration: 0.05, repeat: 5, yoyo: true, ease: 'none' }, 1.85)
      .to([bbbd, forge], { opacity: 0, duration: 0.25 }, 1.9)
      .fromTo(merged, { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'power3.out' }, 2.05)
      .to(loader, { autoAlpha: 0, duration: 0.6, ease: 'power2.inOut' }, 3.0);
  }
  $('[data-loader-skip]')?.addEventListener('click', () => {
    gsap.globalTimeline.getChildren().forEach(() => {});
    if (loader) gsap.to(loader, { autoAlpha: 0, duration: 0.3, onComplete: () => { loader.remove(); document.body.classList.add('is-ready'); startHero(); } });
  });

  /* --------------------------------------------------------
     HERO video + scroll fade-over
  -------------------------------------------------------- */
  // The <video> carries native `autoplay` + `preload="auto"`, so it plays even
  // if this never runs (headless, JS error, slow loader). Here we just slow it
  // down and nudge play() back if the browser deferred it.
  function initHeroVideo() {
    const v = $('[data-hero-video]');
    if (!v) return;
    const slowPlay = () => { v.playbackRate = 0.7; v.play().catch(() => {}); };
    if (v.readyState >= 2) slowPlay();
    else v.addEventListener('loadeddata', slowPlay, { once: true });
  }

  if (!NOMO) {
    // Scrub the dark fade rising bottom→top + lift content as the hero scrolls
    // away. (Do NOT pin .hero__media — it's position:absolute/inset:0 with no
    // intrinsic size, so pinning collapses it to 0×0 and hides the video.)
    ScrollTrigger.matchMedia({
      '(min-width: 0px)': function () {
        gsap.set('.hero__fade', { yPercent: 100 });
        gsap.to('.hero__fade', { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
        gsap.to('.hero__content', { yPercent: -15, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
      },
    });
  }

  /* --------------------------------------------------------
     GENERIC REVEALS  (data-reveal)
  -------------------------------------------------------- */
  document.body.classList.add('is-ready');
  if (!RM && !STATIC) {
    ScrollTrigger.batch('[data-reveal]', {
      start: 'top 88%',
      onEnter: (els) => els.forEach((e, i) => { e.style.transitionDelay = (i % 6) * 0.07 + 's'; e.classList.add('is-in'); }),
      once: true,
    });
  } else {
    $$('[data-reveal]').forEach((e) => e.classList.add('is-in'));
  }

  /* --------------------------------------------------------
     SECTION HEADING SPLIT REVEALS  (data-split, on scroll)
  -------------------------------------------------------- */
  if (!NOMO) {
    $$('[data-split]').forEach((el) => {
      if (el.closest('.hero')) return; // hero handled by loader
      const split = new SplitText(el, { type: 'lines,words', linesClass: 'line' });
      gsap.from(split.words, {
        yPercent: 110, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.045,
        scrollTrigger: { trigger: el, start: 'top 85%', once: true },
      });
    });
  }

  /* --------------------------------------------------------
     PARALLAX
  -------------------------------------------------------- */
  if (!NOMO) {
    $$('[data-parallax]').forEach((el) => {
      const speed = parseFloat(el.getAttribute('data-parallax')) || 0.9;
      const shift = (1 - speed) * 100; // background<1 moves slower
      gsap.fromTo(el, { yPercent: -shift / 2 }, {
        yPercent: shift / 2, ease: 'none',
        scrollTrigger: { trigger: el.parentElement || el, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });
    // inner image parallax inside fixed frames
    $$('[data-parallax-frame]').forEach((frame) => {
      const img = $('[data-parallax-img]', frame);
      if (!img) return;
      gsap.set(img, { scale: 1.14 });
      gsap.fromTo(img, { yPercent: -7 }, {
        yPercent: 7, ease: 'none',
        scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });
  }

  /* --------------------------------------------------------
     PILLARS — stagger + clip reveal
  -------------------------------------------------------- */
  if (!NOMO) {
    $$('[data-pillar]').forEach((p) => {
      const media = $('.pillar__media', p);
      gsap.from(p, { y: 30, opacity: 0, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: p, start: 'top 88%', once: true } });
      if (media) gsap.from(media, { clipPath: 'inset(0 100% 0 0)', duration: 0.9, ease: 'power4.out', scrollTrigger: { trigger: p, start: 'top 88%', once: true } });
    });
  }

  /* --------------------------------------------------------
     MARQUEE — constant scroll, velocity reactive
  -------------------------------------------------------- */
  if (!RM) {
    const track = $('[data-marquee-track]');
    if (track) {
      const base = gsap.to(track, { xPercent: -50, duration: 22, ease: 'none', repeat: -1 });
      let dir = 1;
      if (lenis) {
        lenis.on('scroll', ({ velocity }) => {
          if (!velocity) return;
          const v = gsap.utils.clamp(-1, 1, velocity / 30);
          dir = velocity < 0 ? -1 : 1;
          base.timeScale(dir * (1 + Math.abs(v) * 5));
          gsap.to(base, { timeScale: dir, duration: 0.9, ease: 'power2.out', overwrite: true });
        });
      }
    }
  }

  /* --------------------------------------------------------
     FOUNDERS — slide in from opposite sides
  -------------------------------------------------------- */
  if (!NOMO) {
    $$('[data-founder]').forEach((card) => {
      const dir = card.getAttribute('data-founder-dir') === 'right' ? 1 : -1;
      const stack = $('.founder__stack', card);
      const copy = $('.founder__copy', card);
      const overlays = $$('.founder__nametag, .founder__secondary, .founder__bar, .founder__pull', card);
      const tl = gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 78%', once: true } });
      tl.from(stack, { xPercent: 6 * dir, opacity: 0, duration: 1, ease: 'power3.out' }, 0)
        .from(copy, { y: 30, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.15)
        .from(overlays, { y: 18, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.12 }, 0.5);
    });
  }

  /* --------------------------------------------------------
     TABS
  -------------------------------------------------------- */
  const tabs = $$('[data-tab]');
  const ink = $('[data-tab-ink]');
  function moveInk(btn) {
    if (!ink || !btn) return;
    ink.style.width = btn.offsetWidth + 'px';
    ink.style.transform = `translateX(${btn.offsetLeft - btn.parentElement.querySelectorAll('.tab')[0].offsetLeft}px)`;
  }
  function activateTab(name) {
    tabs.forEach((t) => {
      const on = t.getAttribute('data-tab') === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      if (on) moveInk(t);
    });
    $$('[data-panel]').forEach((p) => {
      const on = p.getAttribute('data-panel') === name;
      p.classList.toggle('is-active', on);
      p.hidden = !on;
    });
    ScrollTrigger.refresh();
  }
  tabs.forEach((t) => t.addEventListener('click', () => activateTab(t.getAttribute('data-tab'))));
  // init ink position
  window.addEventListener('load', () => moveInk($('.tab.is-active')));
  setTimeout(() => moveInk($('.tab.is-active')), 100);

  /* --------------------------------------------------------
     STATS counters
  -------------------------------------------------------- */
  $$('.stat__num').forEach((el) => {
    const end = parseFloat(el.getAttribute('data-count')) || 0;
    const pre = el.getAttribute('data-prefix') || '';
    const suf = el.getAttribute('data-suffix') || '';
    const fmt = (n) => pre + Math.round(n).toLocaleString('en-US') + suf;
    if (NOMO) { el.textContent = fmt(end); return; }
    const obj = { v: 0 };
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(obj, { v: end, duration: 1.8, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(obj.v); } }),
    });
  });

  /* --------------------------------------------------------
     FINAL — staged line reveal
  -------------------------------------------------------- */
  const finalLines = $$('[data-final-line]');
  if (finalLines.length) {
    if (NOMO) finalLines.forEach((l) => (l.style.opacity = 1));
    else {
      gsap.set(finalLines, { y: 18 });
      gsap.to(finalLines, {
        opacity: 1, y: 0, duration: 0.8, ease: 'power3.out', stagger: 0.5,
        scrollTrigger: { trigger: '[data-final]', start: 'top 70%', once: true },
      });
    }
  }

  /* --------------------------------------------------------
     EVENT CTA → membership modal (non-member intercept)
     Wire real destinations here:
       virtual  → external registration link (placeholder)
       inperson → GoHighLevel checkout embed (placeholder)
       recap    → recap video link (placeholder)
  -------------------------------------------------------- */
  const modal = $('[data-modal]');
  let pendingMode = null;
  function openModal(mode) {
    pendingMode = mode;
    if (typeof modal.showModal === 'function') { modal.showModal(); if (lenis) lenis.stop(); }
  }
  function closeModal() { modal.close?.(); if (lenis) lenis.start(); }
  $$('[data-event-cta]').forEach((btn) => {
    btn.addEventListener('click', (e) => { e.preventDefault(); openModal(btn.getAttribute('data-event-mode')); });
  });
  $('[data-modal-close]')?.addEventListener('click', closeModal);
  $('[data-modal-continue]')?.addEventListener('click', () => {
    closeModal();
    // PLACEHOLDER guest path — swap for real flow per mode:
    // if (pendingMode === 'inperson') openGhlCheckout();
    // if (pendingMode === 'virtual')  window.location = VIRTUAL_REG_URL;
    console.info('[guest checkout placeholder] mode =', pendingMode);
  });
  modal?.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  modal?.addEventListener('close', () => { if (lenis) lenis.start(); });

  /* --------------------------------------------------------
     KICKOFF
  -------------------------------------------------------- */
  window.addEventListener('load', () => ScrollTrigger.refresh());
  runLoader();

  // dev: ?static&solo=ID renders only one section at the top for headless capture
  if (STATIC) {
    if (new URLSearchParams(location.search).has('nohero')) {
      const h = $('.hero'); if (h) h.style.display = 'none';
    }
    if (new URLSearchParams(location.search).has('ow')) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const w = document.documentElement.clientWidth;
        const bad = $$('body *').filter((e) => { const r = e.getBoundingClientRect(); return r.right > w + 1 && r.width > 0; });
        const b = document.createElement('div');
        b.style.cssText = 'position:fixed;inset:0 0 auto 0;z-index:99999;background:#fff;color:#000;font:11px monospace;padding:8px;white-space:pre-wrap;max-height:80vh;overflow:auto';
        b.textContent = 'scrollW=' + document.documentElement.scrollWidth + ' clientW=' + w + '\n' +
          bad.slice(0, 24).map((e) => Math.round(e.getBoundingClientRect().right) + 'px ' + e.tagName.toLowerCase() + '.' + ([...e.classList].join('.') || '?')).join('\n');
        document.body.appendChild(b);
      }));
    }
    const solo = new URLSearchParams(location.search).get('solo');
    if (solo) {
      const keep = document.getElementById(solo);
      $$('main > *').forEach((s) => { if (s !== keep) s.style.display = 'none'; });
      if (keep) { keep.style.paddingTop = '7rem'; keep.style.minHeight = '0'; }
      const u84 = new URLSearchParams(location.search).get('tab');
      if (u84) activateTab(u84);
    }
  }
})();
