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
  const hoverFine = matchMedia('(hover: hover) and (pointer: fine)');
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
  const reelLine = mk('div', 'imm-reel-line', reel);
  const dust = mk('canvas', 'imm-dust');
  mk('div', 'imm-vignette');
  const glow = mk('div', 'imm-glow');

  /* ---------- Secciones ---------- */
  const opening = $('.opening-note');
  const strip = $('.manifesto-strip');
  const taste = $('.taste-grid')?.closest('section');
  const essence = $('.essence');
  const diptych = $('.brand-diptych');
  const finale = $('.visit-finale');
  const footer = $('.footer');

  /* ---------- Titulares palabra por palabra ---------- */
  const heads = [$('h2', opening), $('.essence-copy h2'), $('.brand-diptych h2'), $('.finale-copy h2'), $('.footer-title')]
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

  /* ---------- Brújula del recorrido ---------- */
  const chapters = [
    { el: journey, name: 'Entrada' }, { el: track, name: 'Un ratito' }, { el: opening, name: 'Calma' },
    { el: taste, name: 'Antojos' }, { el: essence, name: 'Esencia' }, { el: diptych, name: 'Celebrar' }, { el: finale, name: 'Ven' },
  ].filter(c => c.el);
  const rail = mk('nav', 'imm-rail');
  rail.removeAttribute('aria-hidden');
  rail.setAttribute('aria-label', 'Recorrido de la página');
  chapters.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.label = c.name;
    b.setAttribute('aria-label', `Ir a ${c.name}`);
    b.addEventListener('click', () => {
      const y = c.el === journey ? 0 : c.el.getBoundingClientRect().top + scrollY - (c.el === track ? 0 : 20);
      scrollTo({ top: y, behavior: 'smooth' });
    });
    rail.append(b);
  });
  const chapter = mk('div', 'imm-chapter', null, '<b></b><i></i><span></span>');
  const chNum = $('b', chapter), chName = $('span', chapter);
  let chIndex = -1;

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
    { img: $('.brand-diptych>figure>img'), box: $('.brand-diptych>figure') },
    { img: $('.brand-diptych>div>img'), box: $('.brand-diptych>div>img')?.parentElement },
    { img: $('.visit-finale>img'), box: finale },
  ].filter(p => p.img && p.box).map(p => ({ ...p, top: 0, h: 0 }));
  let jTop = 0, jH = 0, cH = 0, tTop = 0, tH = 0;

  const measure = () => {
    vh = innerHeight;
    jTop = docTop(journey); jH = journey.offsetHeight; cH = cover.offsetHeight;
    tTop = docTop(track); tH = track.offsetHeight;
    secs.forEach(s => { s.top = docTop(s.el); s.h = s.el.offsetHeight; });
    heads.forEach(s => { s.top = docTop(s.el); s.h = s.el.offsetHeight; });
    parallax.forEach(p => { p.top = docTop(p.box); p.h = p.box.offsetHeight; });
    chapters.forEach(c => { c.top = docTop(c.el); c.h = c.el.offsetHeight; });

  };

  /* ---------- Pintado ---------- */
  let cur = scrollY, raf = 0, reelIdx = 0;
  const setReel = idx => {
    if (idx === reelIdx) return;
    const next = $('.reel-next', reel), prev = $('.reel-prev', reel);
    const counter = $('.reel-counter', reel);
    let guard = 4;
    const read = () => parseInt((counter?.textContent || '01').trim(), 10) - 1;
    while (read() !== idx && guard--) (read() < idx ? next : prev)?.click();
    reelIdx = idx;
  };

  const write = (el, property, value) => {
    if (el.style.getPropertyValue(property) !== String(value)) el.style.setProperty(property, value);
  };
  const render = () => {
    const s = cur;
    // Portada: zoom hacia dentro del cuadro
    const dive = clamp((s - jTop) / Math.max(1, jH - cH));
    write(journey, '--dive', dive.toFixed(4));
    write(root, '--imm-dark', clamp(1 - Math.abs(dive - .5) * 2.4).toFixed(3));

    // Secuencia anclada: el scroll elige y empuja la escena
    const r = clamp((s - tTop) / Math.max(1, tH - vh));
    const scenes = 3;
    const idx = Math.min(scenes - 1, Math.floor(r * scenes));
    const sp = clamp(r * scenes - idx);
    write(reel, '--sp', sp.toFixed(4));
    write(reel, '--rp', r.toFixed(4));
    if (r > 0 && r < 1 || idx !== reelIdx) setReel(r <= 0 ? 0 : idx);

    // Entrada de cada sección (--in 0→1 al subir por la pantalla)
    secs.forEach(sec => {
      const top = sec.top - s;
      write(sec.el, '--in', ease(clamp((vh - top) / (vh * sec.span))).toFixed(4));
    });
    heads.forEach(hd => {
      const top = hd.top - s;
      write(hd.el, '--k', clamp((vh * .9 - top) / (vh * .42)).toFixed(4));
    });
    parallax.forEach(p => {
      const mid = p.top - s + p.h / 2 - vh / 2;
      write(p.img, '--imm-y', clamp(mid * -.1, -60, 60).toFixed(1) + 'px');
    });

    // Brújula
    const hudOn = dive > .88;
    write(root, '--imm-hud', hudOn ? 1 : 0);
    body.classList.toggle('imm-hud-on', hudOn);
    let ci = 0;
    chapters.forEach((c, i) => { if (c.top - s <= vh * .5) ci = i; });
    if (ci !== chIndex) {
      chIndex = ci;
      $$('button', rail).forEach((b, i) => i === ci ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
      chapter.classList.add('is-changing');
      setTimeout(() => {
        chNum.textContent = `0${ci + 1}`;
        chName.textContent = chapters[ci].name;
        chapter.classList.remove('is-changing');
      }, 180);
    }
  };

  const tick = () => {
    cur += (scrollY - cur) * (mobile.matches ? .48 : .32);
    if (Math.abs(scrollY - cur) < .3) cur = scrollY;
    render();
    raf = (cur !== scrollY) ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', () => { measure(); wake(); }, { passive: true });

  /* ---------- Puntero: luz cálida, objetos con paralaje y tarjetas con inclinación ---------- */
  if (hoverFine.matches) {
    addEventListener('pointermove', e => {
      glow.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
      glow.classList.add('is-on');
      wake();
    }, { passive: true });
    document.addEventListener('pointerleave', () => glow.classList.remove('is-on'));
    cards.forEach(card => {
      const frame = $('.image-frame', card);
      if (!frame) return;
      card.addEventListener('pointermove', e => {
        const b = card.getBoundingClientRect();
        frame.style.setProperty('--ry', ((e.clientX - b.left) / b.width - .5) * 9 + 'deg');
        frame.style.setProperty('--rx', ((e.clientY - b.top) / b.height - .5) * -9 + 'deg');
      }, { passive: true });
      card.addEventListener('pointerleave', () => { frame.style.setProperty('--rx', '0deg'); frame.style.setProperty('--ry', '0deg'); });
    });
  }

  /* ---------- Polvo de luz ---------- */
  const ctx = dust.getContext('2d');
  const motes = Array.from({ length: mobile.matches ? 22 : 42 }, () => ({
    x: Math.random(), y: Math.random(), z: .3 + Math.random() * .9, r: .8 + Math.random() * 2.2, ph: Math.random() * 6.28,
  }));
  let last = performance.now(), lastS = scrollY, dpr = 1;
  const fit = () => {
    dpr = Math.min(mobile.matches ? 1 : 1.5, devicePixelRatio || 1);
    dust.width = innerWidth * dpr; dust.height = innerHeight * dpr;
  };
  fit(); addEventListener('resize', fit, { passive: true });
  const loop = now => {
    requestAnimationFrame(loop);
    if (document.hidden || reduced.matches || now - last < (mobile.matches ? 1000 / 24 : 1000 / 30)) return;
    const dt = Math.min(50, now - last) / 1000; last = now;
    const ds = (cur - lastS) / vh; lastS = cur;
    ctx.clearRect(0, 0, dust.width, dust.height);
    for (const m of motes) {
      m.y -= dt * .014 * m.z + ds * m.z * .55;
      m.x += Math.sin(now / 2600 + m.ph) * dt * .006;
      if (m.y < -.05) m.y += 1.1; else if (m.y > 1.05) m.y -= 1.1;
      if (m.x < -.05) m.x += 1.1; else if (m.x > 1.05) m.x -= 1.1;
      const a = (.18 + .22 * Math.sin(now / 1500 + m.ph)) * m.z;
      const px = m.x * dust.width, py = m.y * dust.height, pr = m.r * m.z * dpr * 1.6;
      const g = ctx.createRadialGradient(px, py, 0, px, py, pr * 3);
      g.addColorStop(0, `rgba(240,200,130,${a})`); g.addColorStop(1, 'rgba(240,200,130,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, pr * 3, 0, 6.2832); ctx.fill();
    }
  };
  requestAnimationFrame(loop);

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
