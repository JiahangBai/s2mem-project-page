(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const sections = document.querySelectorAll([
    '.project-contributions', '#story', '#dual-sparsity',
    '#requirements', '#method', '.platform-intro',
    '#results', '#rollouts', '#evidence-lab', '#motion-window-explorer'
  ].join(','));
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      entry.target.classList.add('section-entered');
    }
  }, { rootMargin: '0px 0px -7% 0px', threshold: 0.025 });

  for (const section of sections) {
    const bounds = section.getBoundingClientRect();
    // Leave initially visible content and direct anchor targets immediately readable.
    if (bounds.top <= innerHeight && bounds.bottom > 0) continue;
    observer.observe(section);
  }
})();
