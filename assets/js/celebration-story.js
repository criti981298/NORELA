'use strict';

// El álbum acompaña la entrada y salida de la sección, sin retener el scroll.
(() => {
  const section = document.querySelector('.celebration-story');
  if (!section) return;
  const stage = section.querySelector('.celebrate-stage');
  const title = section.querySelector('h2');
  const description = section.querySelector('.celebration-copy>p:not(.eyebrow)');
  const mobile = matchMedia('(max-width: 760px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let top = 0, distance = 1, frame = 0, measureFrame = 0;
  const paint = () => {
    frame = 0;
    if (!mobile.matches || document.hidden) return;
    const p = reduced.matches ? .5 : Math.max(0, Math.min(1, (scrollY + innerHeight * .8 - top) / distance));
    const value = p.toFixed(4);
    if (section.style.getPropertyValue('--celebrate') !== value) section.style.setProperty('--celebrate', value);
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(paint); };
  const measure = () => {
    measureFrame = 0;
    top = scrollY + section.getBoundingClientRect().top;
    distance = Math.max(1, stage.offsetHeight + innerHeight * .6);
    if (mobile.matches) {
      // Incluye el margen que necesitan los marcos al girar, no solo la foto sin transformar.
      const albumTop = title.offsetTop + title.offsetHeight + 36;
      const albumHeight = Math.max(1, description.offsetTop - 28 - albumTop);
      section.style.setProperty('--album-top', `${albumTop}px`);
      section.style.setProperty('--album-height', `${albumHeight}px`);
    }
    queue();
  };
  const queueMeasure = () => { if (!measureFrame) measureFrame = requestAnimationFrame(measure); };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queueMeasure, { passive: true });
  window.addEventListener('load', queueMeasure);
  document.fonts?.ready.then(queueMeasure);
  document.addEventListener('visibilitychange', queue);
  mobile.addEventListener('change', queueMeasure);
  reduced.addEventListener('change', queueMeasure);
  if ('ResizeObserver' in window) new ResizeObserver(queueMeasure).observe(document.querySelector('main'));
  measure();
})();
