(async () => {
  const directory = 'assets/memory-snapshot/';
  const response = await fetch(directory + 'views.json').catch(() => null);
  if (!response?.ok) return;
  const observations = await response.json();
  const panel = document.querySelector('#memory-snapshot');
  const slider = panel.querySelector('input');
  const image = panel.querySelector('img');
  const label = panel.querySelector('output');
  const strip = document.createElement('div');
  strip.className = 'snapshot-strip';
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Historical observations');
  const thumbnails = observations.slice(0, 20).map((observation, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', observation.label);
    const thumbnail = document.createElement('img');
    thumbnail.src = directory + observation.file;
    thumbnail.alt = '';
    thumbnail.loading = 'lazy';
    button.append(thumbnail);
    button.addEventListener('click', () => {
      slider.value = index;
      render();
    });
    strip.append(button);
    return button;
  });
  panel.append(strip);
  function render() {
    const index = Number(slider.value);
    const observation = observations[index];
    thumbnails.forEach((button, position) => {
      button.setAttribute('aria-pressed', position === index);
    });
    image.src = directory + observation.file;
    image.alt = observation.label;
    label.value = observation.label;
    slider.setAttribute('aria-valuetext', observation.label);
  }
  slider.max = observations.length - 1;
  slider.addEventListener('input', render);
  panel.querySelectorAll('[data-snapshot]').forEach(button => {
    button.addEventListener('click', () => {
      slider.value = button.dataset.snapshot;
      render();
    });
  });
  render();
  panel.hidden = false;
})();
