'use strict';

// Solo se reproduce el momento visible. Los demás conservan su fotograma en silencio.
(() => {
  const videos = [...document.querySelectorAll('[data-moment-video]')];
  if (!videos.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Map(videos.map(video => [video, { pixels: 0, height: 0 }]));
  const pending = new WeakSet();
  let current = null;
  let frame = 0;

  const silence = video => {
    video.defaultMuted = true;
    if (!video.muted) video.muted = true;
    if (video.volume !== 0) video.volume = 0;
  };
  const load = video => {
    if (video.hasAttribute('src')) return;
    silence(video);
    video.src = video.dataset.src;
    video.preload = 'metadata';
    video.load();
  };
  const play = video => {
    if (!video.paused || pending.has(video)) return;
    load(video);
    silence(video);
    pending.add(video);
    video.play().then(() => {
      if (current !== video || document.hidden || reduced.matches) video.pause();
    }).catch(() => {
      // Si el dispositivo restringe la reproducción automática, se conserva el fotograma.
    }).finally(() => pending.delete(video));
  };
  const sync = () => {
    frame = 0;
    const candidates = document.hidden || reduced.matches ? [] : videos.filter(video => {
      const { pixels, height } = visible.get(video);
      // Las escenas grandes se valoran respecto a la pantalla, no a su altura completa.
      return pixels > 0 && pixels >= Math.min(height, innerHeight) * .45;
    });
    candidates.sort((a, b) => {
      const distance = video => Math.abs(video.getBoundingClientRect().top + video.clientHeight / 2 - innerHeight / 2);
      return distance(a) - distance(b);
    });
    current = candidates[0] || null;
    videos.forEach(video => {
      if (video !== current) video.pause();
    });
    if (current) play(current);
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(sync); };

  videos.forEach(video => {
    silence(video);
    video.addEventListener('volumechange', () => silence(video));
  });
  if ('IntersectionObserver' in window) {
    const preload = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        load(target);
        preload.unobserve(target);
      });
    }, { rootMargin: '280px 0px' });
    const visibility = new IntersectionObserver(entries => {
      entries.forEach(entry => visible.set(entry.target, {
        pixels: entry.intersectionRect.height,
        height: entry.boundingClientRect.height,
      }));
      queue();
    }, { threshold: Array.from({ length: 21 }, (_, index) => index / 20) });
    videos.forEach(video => { preload.observe(video); visibility.observe(video); });
  } else {
    const measure = () => {
      videos.forEach(video => {
        const rect = video.getBoundingClientRect();
        visible.set(video, {
          pixels: Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)),
          height: rect.height,
        });
      });
      queue();
    };
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    measure();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { current = null; videos.forEach(video => video.pause()); }
    else queue();
  });
  window.addEventListener('pagehide', () => { current = null; videos.forEach(video => video.pause()); });
  window.addEventListener('pageshow', queue);
  reduced.addEventListener('change', queue);
})();
