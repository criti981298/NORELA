'use strict';

/* NORELA · Inmersión del inicio.
   - El scroll nativo NO se secuestra: solo se leen posiciones y se suavizan los valores derivados.
   - Todo se apaga si la persona pidió movimiento reducido. */
(() => {
  const body = document.body;
  if (!body.classList.contains('home-page')) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * (3 - 2 * t);
  const mobile = matchMedia('(max-width: 760px)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const root = document.documentElement;

  const journey = $('.cover-journey');
  const cover = $('.cover-story');
  const reel = $('.norela-reel');
  if (!journey || !cover || !reel) return;

  body.classList.add('imm-on', 'imm-scrub');

  /* ---------- Estructura añadida ---------- */
  const track = document.createElement('div');
  track.className = 'imm-reel-track';
  reel.before(track);
  track.append(reel);

  const mk = (tag, cls, parent, html) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (html) el.innerHTML = html;
    el.setAttribute('aria-hidden', 'true');
    (parent || body).append(el);
    return el;
  };
  const veil = mk('div', 'imm-veil', cover);
  const hint = mk('p', 'imm-hint', cover, 'Desliza para entrar');
  mk('div', 'imm-vignette');

  /* ---------- Secciones ---------- */
  const opening = $('.opening-note');
  const strip = $('.manifesto-strip');
  const taste = $('.taste-grid')?.closest('section');
  const essence = $('.essence');
  const diptych = $('.brand-diptych');
  const finale = $('.visit-finale');

  /* ---------- Titulares palabra por palabra ---------- */
  const heads = [$('.essence-copy h2'), $('.finale-copy h2'), $('.footer-title')]
    .filter(Boolean).map(el => ({ el, top: 0, h: 0 }));
  heads.forEach(item => {
    const h = item.el;
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    let n = 0;
    const walk = node => [...node.childNodes].forEach(child => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const wm = document.createElement('span');
          wm.className = 'imm-wm';
          wm.setAttribute('aria-hidden', 'true');
          wm.innerHTML = `<span class="imm-w" style="--i:${n++}">${part}</span>`;
          frag.append(wm);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== 'BR') walk(child);
    });
    walk(h);
    h.style.setProperty('--n', n);
  });

  /* ---------- Medidas en caché ---------- */
  let vh = innerHeight;
  const docTop = el => el.getBoundingClientRect().top + scrollY;
  const secs = [
    [opening, .55], [strip, .9], [taste, .6], [essence, .7], [diptych, .65], [finale, .8],
  ].filter(([el]) => el).map(([el, span]) => ({ el, span, top: 0, h: 0 }));
  const cards = $$('.taste-card');
  cards.forEach((c, n) => c.style.setProperty('--n', n));
  const parallax = [
    { img: $('.essence-visual img'), box: $('.essence-visual') },
    { img: $('.celebration-photo-main>img'), box: $('.celebration-photo-main') },
    { img: $('.celebration-copy>img'), box: $('.celebration-copy>img')?.parentElement },
    { img: $('.visit-finale>img'), box: finale },
  ].filter(p => p.img && p.box).map(p => ({ ...p, top: 0, h: 0 }));
  let jTop = 0, jH = 0, cH = 0, tTop = 0, tH = 0, maxScroll = 0;

  const measure = () => {
    vh = innerHeight;
    jTop = docTop(journey); jH = journey.offsetHeight; cH = cover.offsetHeight;
    tTop = docTop(track); tH = track.offsetHeight;
    secs.forEach(s => { s.top = docTop(s.el); s.h = s.el.offsetHeight; });
    heads.forEach(s => { s.top = docTop(s.el); s.h = s.el.offsetHeight; });
    parallax.forEach(p => { p.top = docTop(p.box); p.h = p.box.offsetHeight; });
    maxScroll = Math.max(0, root.scrollHeight - vh);

  };

  /* ---------- Pintado ---------- */
  let cur = scrollY, raf = 0, reelIdx = 0, sceneFromScroll = false;
  let lastFrame = 0, sceneX = 0, sceneY = 0, targetX = 0, targetY = 0;
  const setReel = idx => {
    if (idx === reelIdx) return;
    const next = $('.reel-next', reel), prev = $('.reel-prev', reel);
    const counter = $('.reel-counter', reel);
    let guard = 4;
    const read = () => parseInt((counter?.textContent || '01').trim(), 10) - 1;
    sceneFromScroll = true;
    try {
      while (read() !== idx && guard--) (read() < idx ? next : prev)?.click();
      reelIdx = idx;
    } finally { sceneFromScroll = false; }
  };

  // Flechas y teclado recorren la misma secuencia que el desplazamiento.
  reel.addEventListener('norela:scene', event => {
    if (sceneFromScroll) return;
    const index = event.detail.index;
    scrollTo({ top: tTop + Math.max(1, tH - vh) * ((index + .5) / 3), behavior: 'smooth' });
  });

  const write = (el, property, value) => {
    if (el.style.getPropertyValue(property) !== String(value)) el.style.setProperty(property, value);
  };
  const render = () => {
    const s = cur;
    // Portada: zoom hacia dentro del cuadro
    const dive = clamp((s - jTop) / Math.max(1, jH - cH));
    write(journey, '--dive', dive.toFixed(4));
    if (!mobile.matches) {
      write(cover, '--desktop-x', `${sceneX.toFixed(2)}px`);
      write(cover, '--desktop-y', `${sceneY.toFixed(2)}px`);
    }
    // El siguiente apartado se funde sobre el cuadro mientras aparece el verde.
    const entering = ease(clamp((dive - .56) / .38));
    write(reel, '--reel-enter', entering.toFixed(4));
    body.classList.toggle('imm-reel-entering', dive > .54 && dive < 1);
    reel.inert = entering < .05;
    write(root, '--imm-dark', clamp(1 - Math.abs(dive - .5) * 2.4).toFixed(3));

    // Secuencia anclada: el scroll elige y empuja la escena
    const r = clamp((s - tTop) / Math.max(1, tH - vh));
    const scenes = 3;
    const q = r * scenes;
    // Pausas de lectura enlazadas por un travelling horizontal continuo.
    const film = ease(clamp((q - .76) / .42)) + ease(clamp((q - 1.76) / .42));
    const idx = Math.round(film);
    const sp = clamp(q - idx);
    write(reel, '--film', film.toFixed(5));
    write(reel, '--sp', sp.toFixed(4));
    if (r > 0 && r < 1 || idx !== reelIdx) setReel(r <= 0 ? 0 : idx);

    // Entrada de cada sección (--in 0→1 al subir por la pantalla)
    secs.forEach(sec => {
      const top = sec.top - s;
      write(sec.el, '--in', ease(clamp((vh - top) / (vh * sec.span))).toFixed(4));
    });
    heads.forEach(hd => {
      const start = hd.top - vh * .9;
      // La última palabra debe entrar antes de agotar el scroll disponible.
      const distance = Math.max(1, Math.min(vh * .42, maxScroll - 32 - start));
      write(hd.el, '--k', clamp((s - start) / distance).toFixed(4));
    });
    parallax.forEach(p => {
      const mid = p.top - s + p.h / 2 - vh / 2;
      write(p.img, '--imm-y', clamp(mid * -.1, -60, 60).toFixed(1) + 'px');
    });


  };

  const tick = now => {
    const dt = lastFrame ? Math.min(50, now - lastFrame) : 1000 / 60;
    lastFrame = now;
    // La rueda del ratón llega en pasos: se interpola por tiempo, también a 120/144 Hz.
    const desktopIntro = !mobile.matches && Math.min(cur, scrollY) < jTop + jH;
    const blend = desktopIntro ? 1 - Math.exp(-dt / 80) : mobile.matches ? .48 : .32;
    cur += (scrollY - cur) * blend;
    if (Math.abs(scrollY - cur) < .3) cur = scrollY;
    if (!mobile.matches) {
      const pointerBlend = 1 - Math.exp(-dt / 120);
      sceneX += (targetX - sceneX) * pointerBlend;
      sceneY += (targetY - sceneY) * pointerBlend;
      if (Math.abs(targetX - sceneX) < .02) sceneX = targetX;
      if (Math.abs(targetY - sceneY) < .02) sceneY = targetY;
    }
    render();
    const pointerMoving = !mobile.matches && (sceneX !== targetX || sceneY !== targetY);
    raf = (cur !== scrollY || pointerMoving) ? requestAnimationFrame(tick) : 0;
    if (!raf) lastFrame = 0;
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { measure(); wake(); }, { passive: true });
  cover.addEventListener('pointermove', event => {
    if (mobile.matches || !finePointer.matches || reduced.matches) return;
    targetX = (event.clientX / innerWidth - .5) * -10;
    targetY = (event.clientY / innerHeight - .5) * -8;
    wake();
  }, { passive: true });
  cover.addEventListener('pointerleave', () => {
    if (mobile.matches) return;
    targetX = targetY = 0;
    wake();
  });

  /* ---------- Arranque y reglas de seguridad ---------- */
  const start = () => { measure(); cur = scrollY; render(); };
  start();
  addEventListener('load', () => { measure(); wake(); });
  document.fonts?.ready.then(() => { measure(); wake(); });
  let measureFrame = 0;
  if ('ResizeObserver' in window) new ResizeObserver(() => {
    if (!measureFrame) measureFrame = requestAnimationFrame(() => { measureFrame = 0; measure(); wake(); });
  }).observe(root);
  reduced.addEventListener('change', () => { if (reduced.matches) location.reload(); });
})();
