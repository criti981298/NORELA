'use strict';

// Una bienvenida que acompaña el scroll; el mapa se explora cuando la persona lo elige.
(() => {
  const section = document.querySelector('.location-arrival');
  if (!section) return;
  const invitation = section.querySelector('.location-invitation');
  const photos = [...section.querySelectorAll('[data-arrival-view]')];
  const photoNodes = [...invitation.querySelectorAll('.arrival-photos>img')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let top = 0, height = 1, frame = 0, measureFrame = 0, choice = null, selected = -1;
  const paint = () => {
    frame = 0;
    if (document.hidden) return;
    const progress = Math.max(0, Math.min(1, (scrollY + innerHeight * .5 - top) / (height + innerHeight * .2)));
    const raw = Math.max(0, Math.min(1, (progress - .25) / .55));
    const blend = choice ?? (reduced.matches ? 0 : raw * raw * (3 - 2 * raw));
    const value = blend.toFixed(4);
    if (invitation.style.getPropertyValue('--arrival-blend') !== value) invitation.style.setProperty('--arrival-blend', value);
    const current = blend >= .5 ? 1 : 0;
    if (selected !== current) {
      selected = current;
      photos.forEach(button => button.setAttribute('aria-pressed', String(+button.dataset.arrivalView === current)));
      photoNodes.forEach((photo, index) => photo.setAttribute('aria-hidden', String(index !== current)));
    }
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(paint); };
  const measure = () => {
    measureFrame = 0;
    top = scrollY + invitation.getBoundingClientRect().top;
    height = invitation.offsetHeight;
    queue();
  };
  const queueMeasure = () => { if (!measureFrame) measureFrame = requestAnimationFrame(measure); };
  photos.forEach(button => button.addEventListener('click', () => {
    invitation.classList.add('is-photo-chosen');
    choice = +button.dataset.arrivalView;
    paint();
  }));
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queueMeasure, { passive: true });
  window.addEventListener('load', queueMeasure);
  document.fonts?.ready.then(queueMeasure);
  reduced.addEventListener('change', queue);
  document.addEventListener('visibilitychange', queue);
  if ('ResizeObserver' in window) new ResizeObserver(queueMeasure).observe(document.querySelector('main'));

  const map = section.querySelector('.location-map');
  const mapFrame = section.querySelector('.location-map-frame');
  const start = section.querySelector('.arrival-map-start');
  const stop = section.querySelector('.arrival-map-stop');
  const setMapActive = (active, focus = true) => {
    mapFrame.classList.toggle('is-map-active', active);
    map.inert = !active;
    map.tabIndex = active ? 0 : -1;
    start.hidden = active;
    stop.hidden = !active;
    if (focus) (active ? stop : start).focus({ preventScroll: true });
  };
  start.addEventListener('click', () => setMapActive(true));
  stop.addEventListener('click', () => setMapActive(false));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mapFrame.classList.contains('is-map-active')) setMapActive(false);
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) setMapActive(false, false);
  }).observe(mapFrame);
  measure();
})();
