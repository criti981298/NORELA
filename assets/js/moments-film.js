'use strict';

// Solo se reproduce el momento visible. Los demás conservan su fotograma en silencio.
(() => {
  const videos = [...document.querySelectorAll('[data-moment-video]')];
  if (!videos.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ratios = new Map(videos.map(video => [video, 0]));
  const pausedByUser = new WeakSet();
  const allowedByUser = new WeakSet();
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
  const control = video => {
    const button = video.parentElement.querySelector('.moment-playback');
    button.hidden = (ratios.get(video) || 0) === 0;
    button.textContent = video.paused ? 'Ver momento' : 'Pausar';
    button.setAttribute('aria-label', `${video.paused ? 'Reproducir' : 'Pausar'} video: ${video.getAttribute('aria-label')}`);
  };
  const play = video => {
    if (!video.paused || pending.has(video)) return;
    load(video);
    silence(video);
    pending.add(video);
    video.play().then(() => {
      if (current !== video || document.hidden || pausedByUser.has(video)) video.pause();
      control(video);
    }).catch(() => {
      // Si el dispositivo exige un gesto, el mismo control permite iniciar el momento.
      control(video);
    }).finally(() => pending.delete(video));
  };
  const sync = () => {
    frame = 0;
    const candidates = document.hidden ? [] : videos.filter(video =>
      (ratios.get(video) || 0) >= .45 && !pausedByUser.has(video) &&
      (!reduced.matches || allowedByUser.has(video)));
    candidates.sort((a, b) => {
      const distance = video => Math.abs(video.getBoundingClientRect().top + video.clientHeight / 2 - innerHeight / 2);
      return distance(a) - distance(b);
    });
    current = candidates[0] || null;
    videos.forEach(video => {
      if (video !== current) { video.pause(); control(video); }
      else if (reduced.matches || pausedByUser.has(video)) control(video);
    });
    if (current) play(current);
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(sync); };

  videos.forEach(video => {
    silence(video);
    video.addEventListener('volumechange', () => silence(video));
    video.addEventListener('play', () => control(video));
    video.addEventListener('pause', () => control(video));
    video.parentElement.querySelector('.moment-playback').addEventListener('click', () => {
      if (!video.paused) {
        pausedByUser.add(video);
        if (current === video) current = null;
        video.pause();
      } else {
        pausedByUser.delete(video);
        allowedByUser.add(video);
        current = video;
        videos.forEach(other => { if (other !== video) other.pause(); });
        play(video);
      }
    });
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
      entries.forEach(({ target, intersectionRatio }) => ratios.set(target, intersectionRatio));
      queue();
    }, { threshold: [0, .01, .2, .45, .65, .85, 1] });
    videos.forEach(video => { preload.observe(video); visibility.observe(video); });
  } else {
    const measure = () => {
      videos.forEach(video => {
        const rect = video.getBoundingClientRect();
        ratios.set(video, Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0)) / rect.height);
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
