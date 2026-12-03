(() => {
  const overview = document.querySelector('#episode-overview');
  const panel = document.querySelector('#gallery-panel');
  const overviewButton = document.querySelector('#show-episode-overview');
  let builtSuite;
  const visibleMedia = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      if (!isIntersecting || overview.hidden || document.hidden) {
        target.pause();
        return;
      }
      if (!target.getAttribute('src')) target.src = target.dataset.source;
      if (!reduceMotion) target.play().catch(() => {});
    });
  }, {threshold: .35});

  function overviewRecords() {
    const records = suiteRecords();
    if (currentSuite !== 'real') {
      return Array.from(new Map(records.map(record => [record.task, record])).values());
    }
    return ['Mobile ALOHA', 'DOS W1'].flatMap(platform =>
      taskOrder.map(task => records.find(record => record.platform === platform && record.task === task)).filter(Boolean)
    );
  }

  window.showEpisodeOverview = () => {
    player.pause();
    document.querySelector('#wall-video').pause();
    panel.hidden = true;
    overview.hidden = false;
    overviewButton.setAttribute('aria-pressed', 'true');
    document.querySelectorAll('#task-strip button').forEach(button => button.setAttribute('aria-pressed', 'false'));
    if (builtSuite === currentSuite) {
      overview.querySelectorAll('video').forEach(video => {
        visibleMedia.unobserve(video);
        visibleMedia.observe(video);
      });
      return;
    }
    overview.querySelectorAll('video').forEach(video => visibleMedia.unobserve(video));
    const records = overviewRecords();
    overview.replaceChildren();
    overview.setAttribute('aria-label', 'Episode overview');
    const grid = document.createElement('div');
    grid.className = 'episode-grid';
    for (const record of records) {
      const card = document.createElement('article');
      const video = document.createElement('video');
      video.addEventListener('loadeddata', () => card.classList.add('media-ready'));
      card.style.setProperty('--episode-poster', `url(${JSON.stringify(record.poster)})`);
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.poster = record.poster;
      video.dataset.source = record.video;
      video.dataset.bakedSpeed = 'true';
      video.preload = 'none';
      video.setAttribute('aria-label', record.task + ', ' + record.platform);
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'episode-open';
      open.title = record.task;
      const title = document.createElement('strong');
      title.textContent = shorts[record.task] || record.task;
      open.append(title);
      if (currentSuite === 'real') {
        const platform = document.createElement('small');
        platform.textContent = record.platform + (record.source_type === 'paced-demonstration' ? ' · Demonstration' : '');
        open.append(platform);
      }
      open.addEventListener('click', () => {
        chooseTask(record.task, record.platform);
        chooseRecord(configRecords().indexOf(record));
      });
      card.append(video, open);
      grid.append(card);
      visibleMedia.observe(video);
    }
    overview.append(grid);
    builtSuite = currentSuite;
  };

  window.closeEpisodeOverview = () => {
    overview.querySelectorAll('video').forEach(video => video.pause());
    overview.hidden = true;
    panel.hidden = false;
    overviewButton.setAttribute('aria-pressed', 'false');
  };
  overviewButton.addEventListener('click', window.showEpisodeOverview);

  const methodModes = Array.from(document.querySelectorAll('[data-method-mode]'));
  function methodMode(mode) {
    document.querySelector('#method-overview').hidden = mode !== 'overview';
    document.querySelector('#method-details').hidden = mode !== 'details';
    methodModes.forEach(button => button.setAttribute('aria-pressed', button.dataset.methodMode === mode));
  }
  methodModes.forEach(button => button.addEventListener('click', () => methodMode(button.dataset.methodMode)));
  document.querySelectorAll('[data-method-jump]').forEach(link => link.addEventListener('click', () => {
    methodMode('details');
    document.querySelector('[data-mechanism="' + link.dataset.methodJump + '"]').click();
  }));

  const fullscreen = document.querySelector('#film-fullscreen');
  function fullscreenFilm() {
    const start = hero.currentTime;
    fullFilm.muted = hero.muted;
    openFilm();
    fullFilm.currentTime = start;
  }
  fullscreen.addEventListener('click', fullscreenFilm);
  filmDialog.addEventListener('close', () => {
    hero.currentTime = fullFilm.currentTime;
    hero.muted = fullFilm.muted;
  });

  const cards = Array.from(document.querySelectorAll('.dual-card'));
  cards.forEach(card => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'trace-control';
    const evidence = card.classList.contains('evidence-sparse');
    button.textContent = evidence ? 'Trace the brief cue' : 'Highlight history-dependent actions';
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      const active = card.classList.toggle('trace-active');
      button.setAttribute('aria-pressed', active);
      button.textContent = active ? 'Reset timeline' : evidence ? 'Trace the brief cue' : 'Highlight history-dependent actions';
    });
    card.append(button);
  });
})();


(() => {
  const explorer = document.querySelector('#motion-window-explorer');
  const slider = explorer.querySelector('input');
  const value = explorer.querySelector('output');
  const note = explorer.querySelector('#motion-window-note');
  const buttons = [...explorer.querySelectorAll('[data-window-index]')];
  const windows = [0, 2, 5, 10, 20];
  // Paired motion-window sweep in the supplement, 50 episodes per task.
  const sweep = [
    ['Cover Blocks', [4, 0, 40, 42, 46]],
    ['Pick the Unhidden Block', [23, 38, 48, 49, 49]],
    ['Pick Objects in Order', [37, 50, 50, 50, 50]],
    ['Reproduce Route', [24, 44, 42, 50, 50]]
  ];
  const rows = sweep.map(([task]) => {
    const row = document.createElement('div');
    row.className = 'motion-window-row';
    const label = document.createElement('span');
    label.textContent = task;
    const track = document.createElement('div');
    track.className = 'motion-window-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('i');
    track.append(fill);
    const score = document.createElement('strong');
    row.append(label, track, score);
    return {row, fill, score};
  });
  explorer.querySelector('.motion-window-bars').replaceChildren(...rows.map(({row}) => row));
  function render() {
    const index = Number(slider.value);
    const seconds = windows[index];
    value.textContent = seconds + ' s';
    slider.setAttribute('aria-valuetext', seconds + ' seconds');
    rows.forEach(({fill, score}, i) => {
      const successes = sweep[i][1][index];
      fill.style.width = successes * 2 + '%';
      score.textContent = successes * 2 + '%';
      score.title = successes + ' out of 50 successful episodes';
    });
    note.textContent = seconds === 0
      ? 'At 0 s, the selector scores a frame on arrival.'
      : seconds === 2
        ? 'At 2 s, Cover Blocks drops to 0/50. More context helps at later settings.'
        : 'Cover Blocks succeeds in ' + sweep[0][1][index] + ' of 50 episodes at ' + seconds + ' s.';
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  }
  slider.addEventListener('input', render);
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    slider.value = i;
    render();
  }));
  render();
})();
