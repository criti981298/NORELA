'use strict';

// Profundidad con scroll nativo: mide al cambiar el tamaño, pinta solo lo visible.
(() => {
  if (!document.body.classList.contains('immersive-page') || !('IntersectionObserver' in window)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const panels = [...document.querySelectorAll('.chapter-intro, .chapter-invitation, .story-grid, .gallery-grid figure, .visit-welcome, .location-invitation, .m2-hero, .m3-hero, .m2-product, .m3-product, [data-immersive-panel]')];
  const visible = new Set();
  const photos = [...document.querySelectorAll('.chapter-frames, .chapter-invitation > img, .story-grid figure img, .gallery-open-photo img, .visit-photo-main > img, .location-facade img, [data-immersive-photo]')].map(photo => {
    photo.classList.add('chapter-camera');
    return { photo, panel: photo.closest('.chapter-intro, .chapter-invitation, .story-grid, .gallery-grid figure, .visit-welcome, .location-invitation, [data-immersive-panel]'), top: 0, height: 1 };
  });
  let frame = 0, measureFrame = 0;
  const paint = () => {
    frame = 0;
    if (document.hidden || reduced.matches) return;
    const y = scrollY, h = innerHeight;
    photos.forEach(shot => {
      if (!visible.has(shot.panel)) return;
      const p = Math.max(0, Math.min(1, (y + h - shot.top) / (h + shot.height)));
      shot.photo.style.setProperty('--chapter-y', `${((p - .5) * -16).toFixed(1)}px`);
      shot.photo.style.setProperty('--chapter-zoom', (1.035 + p * .025).toFixed(3));
    });
  };
  const queue = () => { if (!frame && !document.hidden && !reduced.matches) frame = requestAnimationFrame(paint); };
  const measure = () => {
    measureFrame = 0;
    // Todas las lecturas preceden a las escrituras para evitar recalcular el layout.
    photos.forEach(shot => {
      if (!shot.panel) return;
      const box = shot.panel.getBoundingClientRect();
      shot.top = scrollY + box.top;
      shot.height = box.height;
    });
    queue();
  };
  const queueMeasure = () => { if (!measureFrame) measureFrame = requestAnimationFrame(measure); };
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      target.classList.toggle('chapter-in-view', isIntersecting);
      if (isIntersecting) visible.add(target); else visible.delete(target);
    });
    queue();
  });
  panels.forEach(panel => observer.observe(panel));
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queueMeasure, { passive: true });
  window.addEventListener('load', queueMeasure);
  document.fonts?.ready.then(queueMeasure);
  document.addEventListener('visibilitychange', queue);
  reduced.addEventListener('change', queue);
  if ('ResizeObserver' in window) new ResizeObserver(queueMeasure).observe(document.querySelector('main'));
  measure();
})();
