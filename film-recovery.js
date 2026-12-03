// Keep native streaming: never fetch an entire second copy of the film on error.
(() => {
  const video = document.getElementById('hero-preview');
  const status = document.getElementById('film-status');
  const message = document.getElementById('film-status-message');
  const retry = document.getElementById('film-retry');
  if (!video || !status || !message || !retry) return;
  const lowerQuality = document.createElement('button');
  lowerQuality.type = 'button';
  lowerQuality.id = 'film-low-data';
  lowerQuality.textContent = 'Use 480p';
  lowerQuality.setAttribute('aria-label', 'Switch film to 480p');
  lowerQuality.hidden = true;
  retry.after(lowerQuality);
  let waiting;
  let longWaiting;
  let waitActive = false;
  let waitSource = video.getAttribute('src');
  let firstFrameRecorded = false;
  function stopWaiting() {
    clearTimeout(waiting);
    clearTimeout(longWaiting);
    waitActive = false;
  }
  function clearStatus() {
    stopWaiting();
    lowerQuality.hidden = true;
    // Pausing must not dismiss an actual media error or its recovery controls.
    if (video.error) return;
    status.hidden = true;
    retry.disabled = false;
  }
  function showStatus(text, offerLowerQuality = false) {
    if (message.textContent !== text) message.textContent = text;
    status.hidden = false;
    lowerQuality.hidden = !offerLowerQuality;
  }
  function isWaiting() {
    const state = window.s2memFilm?.getState();
    const wanted = state ? state.wanted : !video.paused;
    return !video.error && video.readyState < 3 && wanted &&
      (!video.paused || state?.switching || video.dataset.sourceSwitching === 'true');
  }
  function noteWait() {
    if (!isWaiting() || waitActive) return;
    waitActive = true;
    waiting = setTimeout(() => {
      if (!isWaiting()) { clearStatus(); return; }
      showStatus('The film is buffering. You can keep waiting or retry.');
    }, 2000);
    longWaiting = setTimeout(() => {
      if (!isWaiting()) { clearStatus(); return; }
      const quality = window.s2memFilm?.getState().quality || video.dataset.quality;
      const canLower = quality !== '480';
      showStatus(canLower
        ? 'Still buffering? Try 480p to use less data, or keep waiting.'
        : 'The film is still buffering. You can keep waiting or retry.', canLower);
    }, 6000);
  }
  video.addEventListener('error', () => {
    stopWaiting();
    retry.disabled = false;
    showStatus('The film could not load. Please retry or open the video directly.');
  });
  for (const event of ['waiting', 'stalled', 'play']) video.addEventListener(event, noteWait);
  video.addEventListener('loadstart', () => {
    const source = video.getAttribute('src');
    if (source !== waitSource) {
      waitSource = source;
      clearStatus();
    }
    noteWait();
  });
  video.addEventListener('playing', clearStatus);
  video.addEventListener('canplay', clearStatus);
  video.addEventListener('ended', clearStatus);
  video.addEventListener('pause', () => {
    const state = window.s2memFilm?.getState();
    if (!state?.switching || !state.wanted) clearStatus();
  });
  video.addEventListener('filmplaybackintent', event => {
    if (!event.detail.wanted) clearStatus();
    else noteWait();
  });
  retry.addEventListener('click', () => {
    stopWaiting();
    showStatus('Reloading the film…');
    const reload = window.s2memFilm?.retry();
    retry.disabled = !!reload;
    if (reload) reload.then(recovered => {
      if (recovered && !window.s2memFilm.getState().wanted) clearStatus();
    }).finally(() => { retry.disabled = false; });
    else { retry.disabled = false; showStatus('Please reload the page to retry the film.'); }
  });
  lowerQuality.addEventListener('click', () => {
    stopWaiting();
    lowerQuality.disabled = true;
    const change = window.s2memFilm?.setQuality('480');
    showStatus('Switching to 480p…');
    if (change) change.finally(() => { lowerQuality.disabled = false; });
    else { lowerQuality.disabled = false; showStatus('Choose 480p from the quality menu to continue.'); }
  });
  function recordFirstFrame() {
    if (firstFrameRecorded) return;
    firstFrameRecorded = true;
    performance.mark('s2mem-film-first-frame');
    video.dataset.firstFrameMs = String(Math.round(performance.now()));
  }
  if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(recordFirstFrame);
  else video.addEventListener('playing', recordFirstFrame, {once: true});
  if (video.error) showStatus('The film could not load. Please retry or open the video directly.');
  else if (video.readyState < 3) noteWait();
})();
