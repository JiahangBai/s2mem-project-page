(() => {
  const root = document.documentElement;
  const button = document.querySelector('#theme-toggle');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  function apply(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    button.setAttribute('aria-pressed', String(dark));
    button.querySelector('span').textContent = dark ? 'Light' : 'Dark';
    button.querySelector('path').setAttribute('d', dark
      ? 'M12 4v2m0 12v2M4 12h2m12 0h2M6.34 6.34l1.42 1.42m8.48 8.48 1.42 1.42m0-11.32-1.42 1.42m-8.48 8.48-1.42 1.42M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z'
      : 'M20.9 13.35a9 9 0 0 1-10.25-10.25 9 9 0 1 0 10.25 10.25Z');
    themeColor.content = dark ? '#161c24' : '#f8fafc';
  }
  apply(root.dataset.theme === 'dark');
  button.addEventListener('click', () => {
    const dark = root.dataset.theme !== 'dark';
    apply(dark);
    try { localStorage.setItem('s2mem-theme', dark ? 'dark' : 'light'); } catch {}
  });
})();
