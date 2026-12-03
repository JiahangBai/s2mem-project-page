(() => {
  const video = document.querySelector('#hero-preview');
  const chapters = [...document.querySelectorAll('[data-inline-time]')];
  function updateChapter() {
    const current = chapters.findLast(button => Number(button.dataset.inlineTime) <= video.currentTime);
    chapters.forEach(button => {
      if (button === current) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }
  chapters.forEach(button => {
    button.addEventListener('click', () => {
      video.currentTime = Number(button.dataset.inlineTime);
      video.play().catch(() => {});
      updateChapter();
    });
  });
  video.addEventListener('timeupdate', updateChapter);
  updateChapter();
})();

(() => {
  const scene = document.querySelector('#mechanism-scene');
  const link = document.querySelector('#mechanism-evidence-link');
  const experimentLinks = [
    'Inspect the write-timing experiment',
    'Inspect the historical identity probe',
    'Inspect the history-swap experiment'
  ];
  function updateLink() {
    link.textContent = experimentLinks[Number(scene.dataset.active)] || experimentLinks[0];
  }
  link.addEventListener('click', () => {
    document.querySelector('[data-lab="' + Number(scene.dataset.active) + '"]')?.click();
  });
  new MutationObserver(updateLink).observe(scene, { attributes: true, attributeFilter: ['data-active'] });
  updateLink();
})();
