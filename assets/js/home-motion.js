'use strict';

// Anima los elementos existentes, sin duplicar textos ni añadir decoración.
(() => {
  if (!document.body.classList.contains('home-page') || !('IntersectionObserver' in window)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const shots = [...document.querySelectorAll([
    '.opening-note > *', '.manifesto-strip .container',
    '.taste-card .image-frame', '.taste-card .card-heading', '.taste-card > p', '.taste-card .card-action',
    '.essence-visual', '.essence-copy > *', '.brand-diptych > figure > img',
    '.brand-diptych figcaption', '.brand-diptych > div > *', '.finale-copy > *',
    '.footer-top > div > *', '.footer-top > a', '.footer-bottom > *',
  ].join(','))];
  const photos = [...document.querySelectorAll('.taste-card .image-frame img, .essence-visual img, .brand-diptych img, .visit-finale > img')];
  const animations = new Map();
  const visiblePhotos = new Set();
  let entrances;
  let camera;
  let frame = 0;
  const clamp = value => Math.max(0, Math.min(1, value));

  const updateCamera = () => {
    frame = 0;
    if (reduced.matches || document.hidden || document.body.classList.contains('motion-paused')) return;
    visiblePhotos.forEach(photo => {
      const box = photo.getBoundingClientRect();
      const progress = clamp((innerHeight - box.top) / (innerHeight + box.height));
      photo.style.setProperty('--home-photo-y', `${((.5 - progress) * 24).toFixed(2)}px`);
      photo.style.setProperty('--home-photo-scale', (1.015 + progress * .055).toFixed(3));
      photo.style.setProperty('--home-photo-position', `${(43 + progress * 14).toFixed(2)}%`);
    });
  };
  const queueCamera = () => { if (!frame) frame = requestAnimationFrame(updateCamera); };
  const sync = () => {
    entrances?.disconnect();
    camera?.disconnect();
    animations.forEach(animation => animation.cancel());
    animations.clear();
    visiblePhotos.clear();
    if (reduced.matches || document.body.classList.contains('motion-paused')) return;

    entrances = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        animations.get(target)?.cancel();
        animations.delete(target);
        if (!isIntersecting || target.matches(':focus-within')) return;
        const image = target.matches('img, .image-frame, .essence-visual');
        const index = [...target.parentElement.children].indexOf(target);
        const keyframes = image ? [
          { opacity: .35, clipPath: 'inset(10% 6% 10% 6%)', transform: 'translateY(30px)' },
          { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)', transform: 'translateY(0)' },
        ] : [
          { opacity: 0, transform: 'translateY(38px) rotate(.6deg)' },
          { opacity: 1, transform: 'translateY(0) rotate(0)' },
        ];
        animations.set(target, target.animate(keyframes, {
          duration: image ? 1450 : 1050,
          delay: Math.min(index, 3) * 85,
          easing: 'cubic-bezier(.16,1,.3,1)', fill: 'both',
        }));
      });
    }, { threshold: .08, rootMargin: '0px 0px -16px 0px' });
    shots.forEach(shot => entrances.observe(shot));
    camera = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) visiblePhotos.add(target);
        else visiblePhotos.delete(target);
      });
      queueCamera();
    });
    photos.forEach(photo => camera.observe(photo));
    queueCamera();
  };
  document.addEventListener('focusin', event => {
    animations.forEach((animation, target) => {
      if (target.contains(event.target)) animation.finish();
    });
  });
  document.addEventListener('visibilitychange', () => {
    animations.forEach(animation => {
      if (document.hidden) animation.pause();
      else if (animation.playState === 'paused') animation.play();
    });
    if (!document.hidden) queueCamera();
  });
  document.addEventListener('norela:motion', sync);
  reduced.addEventListener('change', sync);
  window.addEventListener('scroll', queueCamera, { passive: true });
  window.addEventListener('resize', queueCamera, { passive: true });
  sync();
})();
