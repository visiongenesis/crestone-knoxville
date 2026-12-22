(() => {
  const video = document.querySelector('#church-flight');
  const button = document.querySelector('.flight-toggle');
  if (!video || !button) return;
  const phone = matchMedia('(max-width: 600px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let wanted = !reduced.matches && !navigator.connection?.saveData;
  let inView = !('IntersectionObserver' in window);
  const reflect = () => {
    button.classList.toggle('playing', !video.paused);
    button.setAttribute('aria-label', (video.paused ? 'Play' : 'Pause') + ' inspection flight');
  };
  function update() {
    if (!inView || !wanted || document.hidden) video.pause();
    else video.play().catch(reflect);
  }
  function size() {
    const name = '/media/inspection-flight/church' + (phone.matches ? '-portrait' : '');
    video.poster = name + '.jpg';
    if (video.getAttribute('src') !== name + '.mp4') {
      const time = video.currentTime;
      video.src = name + '.mp4';
      if (time) video.currentTime = time;
    }
    update();
  }
  button.onclick = () => { wanted = video.paused; update(); };
  video.addEventListener('play', reflect);
  video.addEventListener('pause', reflect);
  video.muted = true;
  video.controls = false;
  button.hidden = false;
  phone.addEventListener('change', size);
  reduced.addEventListener('change', () => {
    if (reduced.matches) { wanted = false; update(); }
  });
  document.addEventListener('visibilitychange', update);
  size();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    }).observe(video);
  }
})();
