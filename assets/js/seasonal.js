/* Decoración aislada: no se crean elementos ni se carga su CSS al desactivarla. */
(() => {
  'use strict';
  if (window.NORELA_SEASONAL?.enabled !== true) return;

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('../css/seasonal.css?v=20261202-bordes', document.currentScript.src).href;
  document.head.append(stylesheet);

  const snowfall = document.createElement('div');
  snowfall.className = 'seasonal-snowfall';
  snowfall.setAttribute('aria-hidden', 'true');
  const flakes = document.createDocumentFragment();
  for (let index = 0; index < 48; index += 1) {
    const flake = document.createElement('span');
    flake.className = 'seasonal-snowflake';
    flake.style.setProperty('--snow-x', `${Math.random() * 100}%`);
    flake.style.setProperty('--snow-size', `${2 + Math.random() * 5}px`);
    flake.style.setProperty('--snow-duration', `${12 + Math.random() * 16}s`);
    flake.style.setProperty('--snow-delay', `${-Math.random() * 28}s`);
    flake.style.setProperty('--snow-drift', `${Math.random() * 100 - 50}px`);
    flake.style.setProperty('--snow-opacity', `${.35 + Math.random() * .5}`);
    flakes.append(flake);
  }
  snowfall.append(flakes);
  document.body.append(snowfall);

  // Solo marcos de fotografías y paneles oscuros: nunca bloques que incluyan
  // márgenes, texto o fondos claros. El adorno comparte el borde del marco.
  const surfaces = document.querySelectorAll([
    '.taste-card .image-frame',
    '.menu-product-visual',
    '.gallery-open-photo',
    '.moment-media',
    '.menu-three .m3-hero',
    '.menu-three .m3-specials',
    '.menu-three .m3-quote',
    '.visit-finale',
    '.chapter-invitation',
    '.location-invitation',
    '.footer',
  ].join(', '));
  surfaces.forEach((surface, index) => {
    surface.classList.add('seasonal-snow-surface');
    const cap = document.createElement('span');
    cap.className = 'seasonal-snow-cap';
    cap.setAttribute('aria-hidden', 'true');
    if (index % 2) cap.classList.add('seasonal-snow-cap--alternate');
    surface.append(cap);
  });
})();
