'use strict';

// Movimiento exclusivo de las fotografías de la carta, sin mover el texto.
(() => {
  if (!document.body.classList.contains('menu-page')) return;
  const photos = [...document.querySelectorAll('.menu-product-visual')];
  if (!photos.length) return;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  let frame = 0;
  const stopped = () => preference.matches || document.hidden || document.body.classList.contains('motion-paused');
  const update = () => {
    frame = 0;
    if (stopped()) return;
    for (const photo of visible) {
      const box = photo.getBoundingClientRect();
      const offset = Math.max(-12, Math.min(12, (innerHeight / 2 - box.top - box.height / 2) * .045));
      photo.style.setProperty('--menu-photo-y', `${offset.toFixed(2)}px`);
    }
  };
  const queue = () => { if (!frame && !stopped()) frame = requestAnimationFrame(update); };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.classList.toggle('is-in-view', entry.isIntersecting);
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      queue();
    });
    photos.forEach(photo => observer.observe(photo));
  } else {
    photos.forEach(photo => { visible.add(photo); photo.classList.add('is-in-view'); });
  }
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  document.addEventListener('norela:motion', queue);
  document.addEventListener('visibilitychange', queue);
  preference.addEventListener('change', queue);
})();
