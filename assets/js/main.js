'use strict';
const toggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('#site-menu');
if (toggle && menu) {
  const setOpen = (open) => {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    const label = toggle.querySelector('.menu-label');
    if (label) label.textContent = open ? 'Cerrar' : 'Menú';
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
  });
  window.matchMedia('(max-width: 760px)').addEventListener('change', () => setOpen(false));
}
document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

// Ambiente continuo: movimiento ligero, interacción y lectura al desplazarse.
(() => {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const cover = document.querySelector('.cover-story');
  const root = document.documentElement;
  let frame = 0;
  let observer;
  let userPaused = false;
  const motionToggle = document.querySelector('[data-motion-toggle]');
  const revealTargets = [...document.querySelectorAll('main .section-heading, main .taste-card, main .essence-visual, main .essence-copy, main .opening-note, main .brand-diptych>*, main .closing, main .story-grid>*, main .values article, main .gallery-grid figure, main .visit-copy, main .location-heading, main .location-card, main .catalog-heading, main .official-item, main .product-card, main .chapter-invitation>div')];
  const parallaxImages = [...document.querySelectorAll('.essence-visual img, .brand-diptych img, .story-grid figure img')];
  const progress = document.createElement('div');
  progress.className = 'reading-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.body.append(progress);

  if (cover) {
    const dust = document.createElement('div');
    dust.className = 'ambient-dust';
    dust.setAttribute('aria-hidden', 'true');
    cover.append(dust);
    cover.addEventListener('pointermove', event => {
      if (preference.matches || userPaused || !finePointer.matches) return;
      const box = cover.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - .5;
      const y = (event.clientY - box.top) / box.height - .5;
      cover.style.setProperty('--scene-x', `${x * -10}px`);
      cover.style.setProperty('--scene-y', `${y * -8}px`);
      cover.style.setProperty('--light-x', `${50 + x * 25}%`);
      cover.style.setProperty('--light-y', `${45 + y * 20}%`);
    }, { passive: true });
    cover.addEventListener('pointerleave', () => {
      cover.style.setProperty('--scene-x', '0px');
      cover.style.setProperty('--scene-y', '0px');
      cover.style.setProperty('--light-x', '50%');
      cover.style.setProperty('--light-y', '45%');
    });
  }

  const updateScroll = () => {
    frame = 0;
    const height = root.scrollHeight - innerHeight;
    progress.style.setProperty('--reading', height > 0 ? Math.min(1, Math.max(0, scrollY / height)) : 0);
    if (preference.matches || userPaused) return;
    for (const img of parallaxImages) {
      const box = img.parentElement.getBoundingClientRect();
      if (box.bottom > 0 && box.top < innerHeight) {
        const offset = Math.max(-12, Math.min(12, (innerHeight / 2 - box.top - box.height / 2) * .035));
        img.style.setProperty('--photo-y', `${offset}px`);
      }
    }
  };
  const queueScroll = () => { if (!frame) frame = requestAnimationFrame(updateScroll); };
  const syncMotion = () => {
    const stopped = preference.matches || userPaused;
    document.body.classList.toggle('motion-paused', stopped);
    if (motionToggle) {
      motionToggle.setAttribute('aria-pressed', String(stopped));
      motionToggle.setAttribute('aria-label', stopped ? 'Reanudar animaciones' : 'Pausar animaciones');
      motionToggle.querySelector('[data-motion-label]').textContent = stopped ? 'Reanudar movimiento' : 'Pausar movimiento';
      motionToggle.hidden = preference.matches;
    }
    if (observer) observer.disconnect();
    revealTargets.forEach(el => el.classList.remove('motion-reveal', 'is-visible'));
    if (!stopped && 'IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => entry.target.classList.toggle('is-visible', entry.isIntersecting));
      }, { threshold: .06, rootMargin: '0px 0px -20px 0px' });
      revealTargets.forEach((el, index) => {
        el.style.setProperty('--reveal-delay', `${index % 3 * 75}ms`);
        el.classList.add('motion-reveal');
        observer.observe(el);
      });
    }
    document.dispatchEvent(new CustomEvent('norela:motion', { detail: { paused: stopped } }));
    queueScroll();
  };
  preference.addEventListener('change', syncMotion);
  motionToggle?.addEventListener('click', () => { userPaused = !userPaused; syncMotion(); });
  document.addEventListener('visibilitychange', () => document.body.classList.toggle('motion-background', document.hidden));
  window.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', queueScroll, { passive: true });
  syncMotion();
})();

/* Secuencia editorial: se reproduce al entrar y también responde al gesto. */
(() => {
  const reel = document.querySelector('.norela-reel');
  if (!reel) return;
  const scenes = [...reel.querySelectorAll('.reel-scene')];
  const steps = [...reel.querySelectorAll('.reel-steps button, [data-reel-step]')];
  const pause = reel.querySelector('.reel-pause');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const bar = document.querySelector('.mobile-visit-bar');
  const cover = document.querySelector('.cover-story');
  const footer = document.querySelector('.footer');
  let active = 0;
  let timer = 0;
  let elapsed = 0;
  let lastTime = 0;
  let userPaused = false;
  let visible = false;
  let focused = false;
  let gesture;
  let barFrame;
  const stopped = () => userPaused || reduced.matches || document.body.classList.contains('motion-paused') || document.hidden || !visible || focused;
  const tick = now => {
    elapsed += now - lastTime;
    lastTime = now;
    reel.style.setProperty('--reel-progress', Math.min(1, elapsed / 6000));
    if (elapsed >= 6000) show(active + 1);
    else timer = requestAnimationFrame(tick);
  };
  const schedule = () => {
    cancelAnimationFrame(timer);
    reel.classList.toggle('is-playing', !stopped());
    if (!stopped()) { lastTime = performance.now(); timer = requestAnimationFrame(tick); }
  };
  const show = index => {
    active = (index + scenes.length) % scenes.length;
    elapsed = 0;
    reel.style.setProperty('--reel-progress', 0);
    scenes.forEach((scene, i) => {
      scene.classList.toggle('is-active', i === active);
      scene.setAttribute('aria-hidden', String(i !== active));
    });
    steps.forEach((step, i) => {
      step.classList.toggle('is-complete', i < active);
      if (i === active) step.setAttribute('aria-current', 'true');
      else step.removeAttribute('aria-current');
    });
    reel.querySelector('.reel-counter').textContent = `0${active + 1} / 0${scenes.length}`;
    schedule();
  };
  steps.forEach((step, i) => step.addEventListener('click', () => show(i)));
  pause?.addEventListener('click', () => {
    userPaused = !userPaused;
    pause.setAttribute('aria-pressed', String(userPaused));
    pause.setAttribute('aria-label', userPaused ? 'Reanudar secuencia' : 'Pausar secuencia');
    if (!userPaused) focused = false;
    schedule();
  });
  reel.querySelector('.reel-prev').addEventListener('click', () => show(active - 1));
  reel.querySelector('.reel-next').addEventListener('click', () => show(active + 1));
  reel.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(active + (event.key === 'ArrowRight' ? 1 : -1));
  });
  reel.addEventListener('pointerdown', event => {
    if (event.target.closest('a,button')) return;
    gesture = { x: event.clientX, y: event.clientY };
  }, { passive: true });
  reel.addEventListener('pointerup', event => {
    if (!gesture) return;
    const x = event.clientX - gesture.x;
    const y = event.clientY - gesture.y;
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.3) show(active + (x < 0 ? 1 : -1));
    gesture = null;
  }, { passive: true });
  reel.addEventListener('pointercancel', () => { gesture = null; });
  reel.addEventListener('pointerleave', () => { gesture = null; });
  reel.addEventListener('focusin', () => { focused = true; schedule(); });
  reel.addEventListener('focusout', event => { if (!reel.contains(event.relatedTarget)) { focused = false; schedule(); } });
  document.addEventListener('norela:motion', schedule);
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', schedule);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      document.body.classList.toggle('reel-in-view', visible);
      schedule();
    }, { threshold: .35 }).observe(reel);
  } else { visible = true; schedule(); }
  const updateBar = () => {
    barFrame = 0;
    if (!bar || !cover || !footer) return;
    const showBar = cover.getBoundingClientRect().bottom < innerHeight * .3 && footer.getBoundingClientRect().top > innerHeight;
    bar.classList.toggle('is-visible', showBar);
    bar.inert = !showBar;
    document.body.classList.toggle('has-visit-bar', showBar);
  };
  const queueBar = () => { if (!barFrame) barFrame = requestAnimationFrame(updateBar); };
  window.addEventListener('scroll', queueBar, { passive: true });
  window.addEventListener('resize', queueBar, { passive: true });
  updateBar();
})();

// El recorrido cambia la luz y la profundidad sin bloquear el desplazamiento.
(() => {
  const journey = document.querySelector('.cover-journey');
  if (!journey) return;
  const essence = document.querySelector('.home-page .essence');
  const finale = document.querySelector('.visit-finale');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let scheduled = 0;
  const clamp = value => Math.max(0, Math.min(1, value));
  const update = () => {
    scheduled = 0;
    if (reduced.matches || document.body.classList.contains('motion-paused')) return;
    const start = journey.getBoundingClientRect();
    journey.style.setProperty('--journey', clamp(-start.top / Math.max(1, start.height - innerHeight)).toFixed(3));
    if (essence) {
      const box = essence.getBoundingClientRect();
      if (box.bottom > 0 && box.top < innerHeight) essence.style.setProperty('--essence-progress', clamp((innerHeight - box.top) / (innerHeight + box.height)).toFixed(3));
    }
    if (finale) {
      const box = finale.getBoundingClientRect();
      if (box.bottom > 0 && box.top < innerHeight) finale.style.setProperty('--finale-y', `${Math.max(-10,Math.min(10,(innerHeight/2-box.top-box.height/2)*.025)).toFixed(1)}px`);
    }
  };
  const queue = () => { if (!scheduled) scheduled = requestAnimationFrame(update); };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  document.addEventListener('norela:motion', queue);
  reduced.addEventListener('change', queue);
  queue();
})();

// Profundidad de los capítulos, accesos de visita y categorías activas.
(() => {
  if (!document.body.classList.contains('chapter-page')) return;
  const intro = document.querySelector('.chapter-intro');
  const bar = document.querySelector('.mobile-visit-bar');
  const footer = document.querySelector('.footer');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  const update = () => {
    frame = 0;
    const box = intro.getBoundingClientRect();
    if (!reduced.matches && !document.body.classList.contains('motion-paused')) intro.style.setProperty('--chapter-copy-y', `${Math.max(-24,Math.min(0,box.top*.055)).toFixed(1)}px`);
    const guide = document.querySelector('.menu-guide');
    const visible = box.bottom < innerHeight * .3 && footer.getBoundingClientRect().top > innerHeight && (!guide || guide.getBoundingClientRect().bottom < 110);
    if (bar) { bar.classList.toggle('is-visible',visible); bar.inert = !visible; }
    document.body.classList.toggle('has-visit-bar',visible);
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(update); };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue, { passive: true });
  document.addEventListener('norela:motion',queue);
  reduced.addEventListener('change',queue);
  queue();
  const index = document.querySelector('.menu-index');
  if (index) {
    const links = [...index.querySelectorAll('a')];
    const sections = links.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean);
    const picker = index.closest('.menu-category-picker');
    const summary = picker?.querySelector('summary');
    const label = picker?.querySelector('.category-current');
    let categoryFrame = 0;
    const updateCategory = () => {
      categoryFrame = 0;
      if (picker?.open) return;
      const readingLine = (summary?.getBoundingClientRect().height || 80) + 48;
      const section = sections.filter(section => section.getBoundingClientRect().top <= readingLine).at(-1);
      links.forEach(link => {
        if (section && link.hash === `#${section.id}`) link.setAttribute('aria-current','location');
        else link.removeAttribute('aria-current');
      });
      if (label) label.textContent = section ? section.querySelector('h2').textContent : 'Toda la carta';
    };
    const queueCategory = () => { if (!categoryFrame) categoryFrame = requestAnimationFrame(updateCategory); };
    window.addEventListener('scroll', queueCategory, { passive: true });
    window.addEventListener('resize', queueCategory, { passive: true });
    window.addEventListener('hashchange', queueCategory);
    window.addEventListener('load', queueCategory);
    queueCategory();
    if (picker) {
      picker.addEventListener('toggle', queueCategory);
      links.forEach(link => link.addEventListener('click', () => { picker.open = false; }));
      document.querySelectorAll('a[href="#categorias"]').forEach(link => link.addEventListener('click', () => {
        picker.open = true;
        summary.focus({ preventScroll: true });
      }));
      document.addEventListener('click', event => {
        if (!picker.contains(event.target) && !event.target.closest('a[href="#categorias"]')) picker.open = false;
      });
      picker.addEventListener('keydown', event => {
        if (event.key === 'Escape') { picker.open = false; summary.focus({ preventScroll: true }); }
      });
    }
  }
})();

// Ver las fotografías de la casa de cerca, sin abandonar la página.
(() => {
  const viewer = document.querySelector('.moment-viewer');
  if (!viewer || typeof viewer.showModal !== 'function') return;
  const triggers = [...document.querySelectorAll('.gallery-open-photo')];
  const photo = viewer.querySelector('.viewer-photo img');
  const caption = viewer.querySelector('.viewer-caption');
  const count = viewer.querySelector('.viewer-count');
  let active = 0;
  let opener;
  let gesture;
  const show = index => {
    active = (index + triggers.length) % triggers.length;
    const figure = triggers[active].closest('figure');
    const original = triggers[active].querySelector('img');
    photo.src = original.currentSrc || original.src;
    photo.alt = original.alt;
    caption.textContent = figure.querySelector('figcaption').textContent.replace(/^\s*\d+\s*/, '');
    count.textContent = `${String(active+1).padStart(2,'0')} / ${String(triggers.length).padStart(2,'0')}`;
  };
  triggers.forEach((trigger,index) => {
    const title = trigger.closest('figure').querySelector('figcaption').textContent.replace(/^\s*\d+\s*/, '');
    trigger.setAttribute('aria-label',`Ver ${title} en pantalla completa`);
    trigger.addEventListener('click', () => {
      show(index);
      opener = trigger;
      viewer.showModal();
      document.body.classList.add('gallery-modal-open');
    });
  });
  viewer.querySelector('.viewer-close').addEventListener('click', () => viewer.close());
  viewer.querySelector('.viewer-prev').addEventListener('click', () => show(active-1));
  viewer.querySelector('.viewer-next').addEventListener('click', () => show(active+1));
  viewer.addEventListener('close', () => {
    document.body.classList.remove('gallery-modal-open');
    if (opener) opener.focus({preventScroll:true});
  });
  viewer.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    show(active+(event.key === 'ArrowRight' ? 1 : -1));
  });
  const area = viewer.querySelector('.viewer-photo');
  area.addEventListener('pointerdown', event => { gesture={x:event.clientX,y:event.clientY}; }, {passive:true});
  area.addEventListener('pointerup', event => {
    if (!gesture) return;
    const x=event.clientX-gesture.x, y=event.clientY-gesture.y;
    if (Math.abs(x)>45 && Math.abs(x)>Math.abs(y)*1.3) show(active+(x<0?1:-1));
    gesture=null;
  }, {passive:true});
  area.addEventListener('pointercancel', () => { gesture=null; });
})();
