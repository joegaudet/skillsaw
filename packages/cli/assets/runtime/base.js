// skillsaw base runtime. `skillsaw <kind> build` inlines this file into each artifact.
// It adds the brand bar, the light / dark toggle, the contents rail and the tabs.
// Data comes from window.SKILLSAW = { brand: "<html of the logo>", name: "<project name>" }.
(() => {
  const root = document.documentElement;
  const data = window.SKILLSAW || {};

  // ---------- theme ----------
  const KEY = 'skillsaw-theme';
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  try { const t = localStorage.getItem(KEY); if (t === 'light' || t === 'dark') root.dataset.theme = t; } catch (e) {}

  function themeButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle';
    const label = () => {
      btn.textContent = isDark() ? '☀ Light' : '☾ Dark';
      btn.setAttribute('aria-label', isDark() ? 'Switch to light mode' : 'Switch to dark mode');
    };
    btn.addEventListener('click', () => {
      const next = isDark() ? 'light' : 'dark';
      root.dataset.theme = next;
      label();
      try { localStorage.setItem(KEY, next); } catch (e) {}
      document.dispatchEvent(new CustomEvent('skillsaw:theme', { detail: next }));
    });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', label);
    label();
    return btn;
  }

  // ---------- brand bar ----------
  function brandBar() {
    const sheet = document.querySelector('main.sheet');
    if (!sheet || sheet.querySelector(':scope > .brand')) return;
    const bar = document.createElement('div');
    bar.className = 'brand';
    const logo = document.createElement('span');
    logo.className = 'brand-logo';
    logo.innerHTML = data.brand || ''; // built by the CLI from the livery; the logo SVG is sanitised there
    bar.append(logo, themeButton());
    sheet.prepend(bar);
  }

  // ---------- contents rail ----------
  function contents() {
    const nav = document.querySelector('nav.toc');
    if (!nav || nav.children.length) return;
    const heads = [...document.querySelectorAll('main.sheet section[id] > h2')];
    if (!heads.length) return;
    const over = document.createElement('div');
    over.className = 'overline';
    over.textContent = 'Contents';
    nav.append(over);
    const links = heads.map((h) => {
      const a = document.createElement('a');
      a.href = '#' + h.parentElement.id;
      a.textContent = h.textContent;
      nav.append(a);
      return a;
    });
    if (!('IntersectionObserver' in window)) return;
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
      const first = heads.findIndex((h) => seen.has(h.parentElement));
      links.forEach((a, i) => a.classList.toggle('on', i === first));
    }, { rootMargin: '-10% 0px -60% 0px' });
    heads.forEach((h) => io.observe(h.parentElement));
  }

  // ---------- tabs ----------
  // <div class="tabs" data-group="g"><button data-tab="a">A</button>…</div>
  // <div class="tab-panel" data-group="g" data-tab="a">…</div>
  function tabs() {
    document.querySelectorAll('.tabs').forEach((bar) => {
      const group = bar.dataset.group || '';
      const buttons = [...bar.querySelectorAll('button[data-tab]')];
      const panels = [...document.querySelectorAll('.tab-panel')].filter((p) => (p.dataset.group || '') === group);
      bar.setAttribute('role', 'tablist');
      const show = (name) => {
        buttons.forEach((b) => { b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(b.dataset.tab === name)); });
        panels.forEach((p) => { p.hidden = p.dataset.tab !== name; });
      };
      buttons.forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
      const start = buttons.find((b) => b.getAttribute('aria-selected') === 'true') || buttons[0];
      if (start) show(start.dataset.tab);
    });
  }

  const start = () => { brandBar(); contents(); tabs(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
