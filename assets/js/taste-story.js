'use strict';

// Los mismos antojos se recorren como escenas, sin atrapar el scroll.
(() => {
  const section = document.querySelector('.taste-story');
  if (!section) return;
  const grid = section.querySelector('.taste-grid');
  const cards = [...grid.querySelectorAll('.taste-card')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!cards.length || reduced.matches) return;
  const stage = document.createElement('div');
  stage.className = 'taste-stage';
  section.append(stage);
  stage.append(section.querySelector('.taste-gesture'), grid, section.querySelector('.taste-scroll-hint'));
  section.classList.add('is-enhanced');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      stage.classList.toggle('taste-in-view', entries[0].isIntersecting);
    }, { threshold: .25 }).observe(stage);
  } else stage.classList.add('taste-in-view');
  let top = 0, distance = 1, frame = 0, measureFrame = 0, active = -1;

  const show = index => {
    if (active === index) return;
    active = index;
    cards.forEach((card, i) => {
      card.classList.toggle('is-taste-active', i === index);
      card.classList.toggle('is-taste-before', i < index);
      card.setAttribute('aria-hidden', String(i !== index));
      card.inert = i !== index;
    });
  };
  const paint = () => {
    frame = 0;
    if (document.hidden || reduced.matches) return;
    const progress = Math.max(0, Math.min(1, (scrollY - top) / distance));
    const index = Math.min(cards.length - 1, Math.floor(progress * cards.length));
    show(index);
    const local = Math.min(1, progress * cards.length - index);
    const photo = cards[index].querySelector('img');
    photo.style.setProperty('--taste-camera', local.toFixed(4));
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(paint); };
  const measure = () => {
    measureFrame = 0;
    top = scrollY + section.getBoundingClientRect().top;
    distance = Math.max(1, section.offsetHeight - stage.offsetHeight);
    queue();
  };
  const queueMeasure = () => { if (!measureFrame) measureFrame = requestAnimationFrame(measure); };

  // Teclado y gesto horizontal llevan al centro de cada escena; bajar sigue siendo nativo.
  const go = (index, focus = false) => {
    const target = Math.max(0, Math.min(cards.length - 1, index));
    scrollTo({ top: top + distance * ((target + .35) / cards.length), behavior: focus ? 'instant' : 'smooth' });
    if (focus) { show(target); requestAnimationFrame(() => cards[target].focus({ preventScroll: true })); }
  };
  stage.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go(active + (event.key === 'ArrowRight' ? 1 : -1), true);
  });
  let gesture, swiped = false;
  stage.addEventListener('pointerdown', event => { gesture = { x: event.clientX, y: event.clientY }; swiped = false; }, { passive: true });
  stage.addEventListener('pointerup', event => {
    if (!gesture) return;
    const x = event.clientX - gesture.x, y = event.clientY - gesture.y;
    if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 1.4) { swiped = true; go(active + (x < 0 ? 1 : -1)); }
    gesture = null;
  }, { passive: true });
  stage.addEventListener('pointercancel', () => { gesture = null; });
  stage.addEventListener('click', event => { if (swiped) { event.preventDefault(); swiped = false; } }, true);
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queueMeasure, { passive: true });
  window.addEventListener('load', queueMeasure);
  document.fonts?.ready.then(queueMeasure);
  document.addEventListener('visibilitychange', queue);
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    section.classList.remove('is-enhanced');
    cards.forEach(card => { card.inert = false; card.removeAttribute('aria-hidden'); });
  });
  if ('ResizeObserver' in window) new ResizeObserver(queueMeasure).observe(document.querySelector('main'));
  show(0);
  measure();
})();
