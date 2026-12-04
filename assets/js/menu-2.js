'use strict';

// Las fotografías se mueven desde el primer momento, sin gestos del visitante.
(() => {
  const picker = document.querySelector('#m2-category');
  const sections = [...document.querySelectorAll('.m2-category')];
  const pause = document.querySelector('.m2-motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;

  picker.addEventListener('change', () => {
    const target = document.getElementById(picker.value);
    if (!target) return;
    history.replaceState(null, '', `#${target.id}`);
    target.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
  });

  const updateCategory = () => {
    frame = 0;
    const line = document.querySelector('.m2-category-bar').getBoundingClientRect().bottom + 35;
    const active = sections.filter(section => section.getBoundingClientRect().top <= line).at(-1);
    if (active && document.activeElement !== picker) picker.value = active.id;
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(updateCategory); };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  window.addEventListener('load', queue);
  window.addEventListener('hashchange', queue);
  queue();

  pause.addEventListener('click', () => {
    const paused = document.body.classList.toggle('m2-motion-paused');
    pause.setAttribute('aria-pressed', String(paused));
    pause.setAttribute('aria-label', paused ? 'Reanudar animaciones' : 'Pausar animaciones');
  });
})();
