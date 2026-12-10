'use strict';

// Una sola entrada por bloque: salir de pantalla nunca lo oculta ni lo reinicia.
(() => {
  if (!document.body.matches('.home-page, .immersive-page') || !('IntersectionObserver' in window)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const shots = [...document.querySelectorAll([
    '.opening-note > *', '.manifesto-strip .container', '.taste-card',
    '.essence-copy > *', '.brand-diptych > *', '.finale-copy > *',
    '.footer-top > *', '.footer-bottom > *',
    '.story-grid article > *', '.values article', '.gallery-grid figure',
    '.visit-copy > *', '.location-heading > *', '.location-card', '.location-afterword',
    '.menu-guide-heading > *', '.menu-path', '.official-category .catalog-heading', '.official-item',
    '.product-card', '.chapter-invitation > div > *',
    '.m2-category-heading', '.m3-category-heading', '.m2-product', '.m3-product',
    '.m2-quote > *', '.m3-quote > *', '.m2-colophon > *', '.m3-colophon > *', '[data-reveal]',
  ].join(','))].filter(shot => !shot.closest('.taste-story, .celebration-story') && !shot.matches('.location-arrival .location-card'));
  const seen = new WeakSet();
  const animations = new Map();
  let observer;
  const finish = () => {
    animations.forEach(animation => animation.cancel());
    animations.clear();
  };
  const sync = () => {
    observer?.disconnect();
    finish();
    if (reduced.matches || document.body.classList.contains('motion-paused')) return;
    observer = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting || seen.has(target)) return;
        // Desobservar ANTES de moverlo evita realimentar el detector con su animación.
        seen.add(target);
        observer.unobserve(target);
        if (target.matches(':focus-within') || document.hidden) return;
        const animation = target.animate([
          { opacity: .8, transform: 'translateY(12px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], { duration: 700, easing: 'cubic-bezier(.2,.65,.3,1)' });
        animations.set(target, animation);
        animation.onfinish = () => {
          animations.delete(target);
          animation.cancel();
        };
      });
    }, { threshold: 0, rootMargin: '0px 0px -24px 0px' });
    shots.forEach(shot => { if (!seen.has(shot)) observer.observe(shot); });
  };
  document.addEventListener('focusin', event => {
    animations.forEach((animation, target) => {
      if (target.contains(event.target)) { animation.cancel(); animations.delete(target); }
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finish();
  });
  document.addEventListener('norela:motion', sync);
  reduced.addEventListener('change', sync);

  // La portada conserva su movimiento, sin seguir consumiendo recursos fuera de vista.
  const cover = document.querySelector('.cover-story');
  if (cover) new IntersectionObserver(entries => {
    cover.classList.toggle('home-offscreen', !entries[0].isIntersecting);
  }).observe(cover);
  sync();
})();
