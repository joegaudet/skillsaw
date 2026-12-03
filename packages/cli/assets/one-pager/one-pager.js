// Feature one-pager runtime. It connects the page to the mock-up pages that it embeds:
// each mock-up tells its height, and the page tells each mock-up the light or dark theme.
(() => {
  const frames = [...document.querySelectorAll('.viewer iframe')];
  const tell = (frame) => {
    const theme = document.documentElement.dataset.theme;
    if (theme && frame.contentWindow) frame.contentWindow.postMessage({ skillsawTheme: theme }, '*');
  };
  window.addEventListener('message', (e) => {
    const frame = frames.find((f) => f.contentWindow === e.source);
    const height = frame && e.data && Number(e.data.skillsawHeight);
    if (!frame || !height) return;
    if (height > 100) frame.style.height = Math.min(height, 4000) + 'px';
    tell(frame); // a mock-up sends its height when it loads, so this also gives it the theme
  });
  document.addEventListener('skillsaw:theme', () => frames.forEach(tell));
})();
