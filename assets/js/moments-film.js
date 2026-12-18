'use strict';

// Los momentos arrancan al entrar en pantalla y siempre permanecen en silencio.
(() => {
  const videos = [...document.querySelectorAll('[data-moment-video]')];
  if (!videos.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px)');
  const visible = new Map(videos.map(video => [video, { pixels: 0, height: 0 }]));
  const pending = new WeakSet();
  const attempts = new WeakMap();
  const retries = new Map();
  let wanted = new Set();
  let frame = 0;

  const silence = video => {
    video.defaultMuted = true;
    if (!video.muted) video.muted = true;
    if (video.volume !== 0) video.volume = 0;
  };
  const load = video => {
    if (video.hasAttribute('src')) return;
    silence(video);
    video.preload = 'auto';
    video.src = video.dataset.src;
    video.load();
  };
  const retry = video => {
    const count = attempts.get(video) || 0;
    if (count >= 3 || retries.has(video) || !wanted.has(video) || document.hidden || reduced.matches) return;
    attempts.set(video, count + 1);
    retries.set(video, setTimeout(() => {
      retries.delete(video);
      if (wanted.has(video)) play(video);
    }, [150, 450, 1000][count]));
  };
  const play = video => {
    if (!wanted.has(video) || document.hidden || reduced.matches) return;
    silence(video);
    video.autoplay = true;
    load(video);
    if (!video.paused || pending.has(video)) return;
    pending.add(video);
    video.play().then(() => {
      if (!wanted.has(video) || document.hidden || reduced.matches) video.pause();
      else attempts.set(video, 0);
    }).catch(error => {
      if (error.name !== 'NotSupportedError') retry(video);
    }).finally(() => pending.delete(video));
  };
  const sync = () => {
    frame = 0;
    let candidates = document.hidden || reduced.matches ? [] : videos.filter(video => {
      const { pixels, height } = visible.get(video);
      return pixels >= (mobile.matches ? 8 : Math.min(height, innerHeight) * .45) && pixels > 0;
    });
    if (!mobile.matches) {
      candidates.sort((a, b) => {
        const distance = video => Math.abs(video.getBoundingClientRect().top + video.clientHeight / 2 - innerHeight / 2);
        return distance(a) - distance(b);
      });
      candidates = candidates.slice(0, 1);
    }
    // En celular, el clip entrante puede arrancar mientras termina de salir el anterior.
    wanted = new Set(candidates);
    videos.forEach(video => {
      if (wanted.has(video)) return;
      video.autoplay = false;
      video.pause();
      if (retries.has(video)) clearTimeout(retries.get(video));
      retries.delete(video);
      attempts.delete(video);
    });
    candidates.forEach(play);
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(sync); };
  const measure = () => {
    videos.forEach(video => {
      const rect = video.getBoundingClientRect();
      visible.set(video, {
        pixels: Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)),
        height: rect.height,
      });
    });
  };
  const stop = () => {
    wanted.clear();
    retries.forEach(clearTimeout);
    retries.clear();
    videos.forEach(video => { video.autoplay = false; video.pause(); });
  };

  videos.forEach(video => {
    silence(video);
    video.autoplay = false;
    video.playsInline = true;
    video.setAttribute('webkit-playsinline', '');
    video.addEventListener('volumechange', () => silence(video));
    video.addEventListener('play', () => {
      silence(video);
      if (!wanted.has(video) || document.hidden || reduced.matches) video.pause();
    });
    ['loadedmetadata', 'loadeddata', 'canplay'].forEach(event => video.addEventListener(event, queue));
  });
  if ('IntersectionObserver' in window) {
    const preload = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        load(target);
        preload.unobserve(target);
      });
    }, { rootMargin: `${Math.max(innerHeight, 600)}px 0px` });
    const visibility = new IntersectionObserver(entries => {
      entries.forEach(entry => visible.set(entry.target, {
        pixels: entry.intersectionRect.height,
        height: entry.boundingClientRect.height,
      }));
      queue();
    }, { threshold: [...new Set([0, .001, .005, .01, .025, ...Array.from({ length: 20 }, (_, i) => (i + 1) / 20)])] });
    videos.forEach(video => { preload.observe(video); visibility.observe(video); });
  } else {
    window.addEventListener('scroll', () => { measure(); queue(); }, { passive: true });
  }
  window.addEventListener('resize', () => { measure(); queue(); }, { passive: true });
  // Recupera el arranque dentro del gesto real si el navegador móvil lo requiere.
  const gesture = () => {
    if (document.hidden || reduced.matches) return;
    measure();
    videos.forEach(video => attempts.delete(video));
    sync();
  };
  document.addEventListener('touchend', gesture, { passive: true, capture: true });
  document.addEventListener('pointerdown', gesture, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else { measure(); queue(); }
  });
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', () => { measure(); queue(); });
  reduced.addEventListener('change', queue);
})();
