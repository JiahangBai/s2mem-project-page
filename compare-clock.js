(() => {
  const panel = document.querySelector('#case-comparison');
  const play = document.querySelector('#compare-play');
  const slider = document.querySelector('#compare-clock');
  const output = document.querySelector('#compare-time');
  const rate = 1.5;
  let videos = [];
  let clock = 0;
  let origin = 0;
  let playing = false;
  let animation;

  function sync(force = false) {
    videos.forEach(video => {
      if (!Number.isFinite(video.duration)) return;
      const target = Math.min(clock, video.duration);
      if (force || Math.abs(video.currentTime - target) > 0.25) {
        video.currentTime = target;
      }
    });
    slider.value = clock;
    const seconds = Math.floor(clock);
    output.value = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(animation);
    videos.forEach(video => video.pause());
    play.textContent = 'Play comparison';
  }

  function tick(now) {
    clock = Math.min(Number(slider.max), (now - origin) * rate / 1000);
    sync();
    if (clock >= Number(slider.max)) pause();
    else animation = requestAnimationFrame(tick);
  }

  function start() {
    if (slider.disabled) return;
    if (clock >= Number(slider.max)) clock = 0;
    sync(true);
    origin = performance.now() - clock * 1000 / rate;
    playing = true;
    play.textContent = 'Pause comparison';
    videos.forEach(video => {
      video.playbackRate = rate;
      if (video.currentTime < video.duration) video.play().catch(() => {});
    });
    animation = requestAnimationFrame(tick);
  }

  function initialize() {
    pause();
    videos = [...panel.querySelectorAll('video')];
    clock = 0;
    function setBounds() {
      slider.max = Math.max(0, ...videos.map(video => Number.isFinite(video.duration) ? video.duration : 0));
      slider.disabled = Number(slider.max) === 0;
      play.disabled = slider.disabled;
    }
    videos.forEach(video => {
      video.autoplay = false;
      video.loop = false;
      video.controls = false;
      video.pause();
      video.addEventListener('play', () => {
        if (!playing) video.pause();
        else video.playbackRate = rate;
      });
      video.addEventListener('loadedmetadata', setBounds);
    });
    setBounds();
    sync();
  }

  play.addEventListener('click', () => playing ? pause() : start());
  slider.addEventListener('input', () => {
    const resume = playing;
    pause();
    clock = Number(slider.value);
    sync(true);
    if (resume && clock < Number(slider.max)) start();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  new IntersectionObserver(entries => { if (!entries[0].isIntersecting) pause(); }).observe(panel);
  new MutationObserver(initialize).observe(panel, { childList: true });
  initialize();
})();
