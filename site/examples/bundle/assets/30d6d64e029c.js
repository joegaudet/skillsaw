// skillsaw embed mark. `skillsaw <kind> build` puts this script in the style block of each document
// page, in the head, so it runs before the body. In a frame of the knowledge base viewer (?kb=1), it
// marks the page as embedded and sets the theme of the viewer, so the first paint has both.
// base.js does the rest of embed mode.
(() => {
  const query = new URLSearchParams(location.search);
  if (query.get('kb') !== '1' || window.parent === window) return;
  const root = document.documentElement;
  root.setAttribute('data-sk-embed', '');
  const theme = query.get('theme');
  if (theme === 'dark' || theme === 'light') root.dataset.theme = theme;
})();
