(() => {
  const players = ['hero-preview', 'full-film'].map(id => document.getElementById(id));
  const source = players[0].querySelector('track').src;
  const toSeconds = stamp => stamp.split(':').reduce((seconds, value) => seconds * 60 + Number(value), 0);
  let cues = [];

  const update = players.map((video, index) => {
    const rail = document.createElement('div');
    rail.className = 'film-caption-rail';
    rail.setAttribute('aria-label', 'English captions');
    (index === 0 ? video.parentElement : video).after(rail);

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'CC';
    button.className = 'film-caption-toggle';
    button.setAttribute('aria-label', 'English captions');
    button.setAttribute('aria-pressed', 'true');
    (index === 0 ? document.querySelector('#hero-toggle') : document.querySelector('#film-dialog .dialog-close')).before(button);

    let visible = true;
    function render() {
      const native = Array.from(video.textTracks).some(track => track.mode === 'showing');
      const cue = visible && !native && cues.find(({start, end}) => video.currentTime >= start && video.currentTime < end);
      rail.textContent = cue ? cue.text : '';
    }
    button.addEventListener('click', () => {
      visible = !visible;
      button.setAttribute('aria-pressed', String(visible));
      render();
    });
    for (const event of ['timeupdate', 'seeking', 'seeked']) video.addEventListener(event, render);
    video.textTracks.addEventListener('change', render);
    return render;
  });

  fetch(source).then(response => {
    if (!response.ok) throw new Error('Caption track unavailable');
    return response.text();
  }).then(text => {
    cues = Array.from(text.matchAll(/^(\d{2}:\d{2}:\d{2}\.\d{3}) --> (\d{2}:\d{2}:\d{2}\.\d{3})[^\n]*\n([^\n]+)/gm),
      ([, start, end, line]) => ({ start: toSeconds(start), end: toSeconds(end), text: line }));
    update.forEach(render => render());
  }).catch(() => {
    for (const video of players) video.textTracks[0].mode = 'showing';
  });
})();
