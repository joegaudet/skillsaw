// skillsaw base runtime. `skillsaw <kind> build` inlines this file into each artifact.
// It adds the brand bar, the light / dark toggle, the Markdown of the page, the contents rail and
// the tabs.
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

  // ---------- Markdown ----------
  // The page as Markdown, for an LLM. markdown.js (window.SkillsawMarkdown) turns a plain tree into
  // the text; this part makes the tree from the live page, so the text has what a script drew.
  // A kind script gives its own Markdown for an element, for example a view that shows one step:
  //   SKILLSAW.markdownFor('#app', (el) => '## Steps\n\n…')
  const own = [];
  data.markdownFor = (selector, fn) => own.push({ selector, fn });

  // The text of a ::before or ::after: only quoted strings, not counter() or attr().
  function pseudoText(el, which) {
    const v = getComputedStyle(el, which).content;
    if (!v || v === 'none' || v === 'normal') return '';
    return [...v.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1].replace(/\\(.)/g, '$1')).join('');
  }

  function mdTree(el, inPre) {
    const node = { tag: el.localName, attrs: {}, children: [] };
    for (const a of el.attributes) node.attrs[a.name] = a.value;
    if (node.attrs['data-md'] === 'skip') return node;
    for (const o of own) {
      if (!el.matches(o.selector)) continue;
      try {
        return { tag: '#md', attrs: {}, children: [String(o.fn(el) || '')] };
      } catch (e) {
        console.error('skillsaw: the Markdown of ' + o.selector + ' failed', e);
      }
    }
    // A chart or a rendered diagram: only its label. A diagram keeps its Mermaid source elsewhere.
    if (el.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
      const title = el.querySelector(':scope > title');
      if (!node.attrs['aria-label'] && title) node.attrs['aria-label'] = title.textContent;
      return node;
    }
    const style = getComputedStyle(el);
    if (style.display !== 'none') node.attrs['#display'] = style.display;
    // An inline badge with a side margin, such as the id of a requirement, has no space in the HTML.
    if (/^inline/.test(style.display)) {
      const left = parseFloat(style.marginLeft) > 0;
      const right = parseFloat(style.marginRight) > 0;
      if (left || right) node.attrs['#space'] = left && right ? 'both' : left ? 'before' : 'after';
    }
    const pre = inPre || node.tag === 'pre';
    const before = pre ? '' : pseudoText(el, '::before');
    const after = pre ? '' : pseudoText(el, '::after');
    if (before) node.children.push({ tag: '#before', attrs: {}, children: [before] });
    for (const c of el.childNodes) {
      if (c.nodeType === 3) node.children.push(c.data);
      else if (c.nodeType === 1) node.children.push(mdTree(c, pre));
    }
    if (after) node.children.push({ tag: '#after', attrs: {}, children: [after] });
    return node;
  }

  function pageMarkdown(sheet) {
    return window.SkillsawMarkdown ? window.SkillsawMarkdown.toMarkdown(mdTree(sheet, false)) : '';
  }

  // The file name: the folder of an index.html, else the name of the file, else the title.
  function mdName() {
    const clean = (text) => text.replace(/\.html?$/i, '').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '');
    let parts = [];
    try { parts = decodeURIComponent(location.pathname).split('/').filter(Boolean); } catch (e) {}
    let name = parts.pop() || '';
    // A path with no HTML file, such as a published page, has no useful name: the title is used.
    if (/^index(\.inline)?\.html?$/i.test(name)) name = parts.pop() || '';
    else if (!/\.html?$/i.test(name)) name = '';
    return (clean(name) || clean(document.title).toLowerCase() || 'page') + '.md';
  }

  function markdownView(sheet) {
    if (!window.SkillsawMarkdown) return null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'md-toggle';
    btn.textContent = 'Markdown';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'skillsaw-markdown');
    const panel = document.createElement('div');
    panel.className = 'md-panel';
    panel.id = 'skillsaw-markdown';
    panel.dataset.md = 'skip';
    panel.hidden = true;
    panel.innerHTML =
      '<div class="md-bar"><p>The text of this page as Markdown, for an LLM. Each diagram is its Mermaid source.</p>' +
      '<span class="md-actions"><button type="button" data-act="copy">Copy</button>' +
      '<button type="button" data-act="save">Download .md</button>' +
      '<span class="md-said" role="status"></span></span></div>' +
      '<pre class="md-text" tabindex="0" aria-label="Markdown of this page"><code></code></pre>';
    const code = panel.querySelector('code');
    const said = panel.querySelector('.md-said');
    // The page can change after it loads (a diagram state, a filter), so each use makes the text again.
    const fresh = () => (code.textContent = pageMarkdown(sheet));
    let quiet = 0;
    const say = (text) => {
      said.textContent = text;
      clearTimeout(quiet);
      quiet = setTimeout(() => (said.textContent = ''), 4000);
    };
    btn.addEventListener('click', () => {
      const open = panel.hidden;
      if (open) fresh();
      panel.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });
    panel.querySelector('[data-act="copy"]').addEventListener('click', async () => {
      const text = fresh();
      try {
        await navigator.clipboard.writeText(text);
        say('Copied.');
      } catch (e) {
        // No clipboard access (an old browser, or a frame with no permission): select the text.
        const range = document.createRange();
        range.selectNodeContents(code);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        say('Press Ctrl+C or ⌘C to copy the selected text.');
      }
    });
    // On claude.ai a page cannot start a download: the viewer saves the file for the page with the
    // `downloads` capability, which the page has when it is published with it. In a viewer with no
    // capability, the button is hidden: Copy still works.
    const save = panel.querySelector('[data-act="save"]');
    const viewer = () => !!(window.claude && typeof window.claude.use === 'function');
    let downloads; // undefined: not asked; null: the viewer cannot save; else the capability
    const ask = () => {
      if (!viewer() || downloads !== undefined) return;
      downloads = null;
      save.hidden = true;
      Promise.resolve(window.claude.use('downloads')).then((d) => {
        downloads = d || null;
        save.hidden = !downloads;
      }, () => {});
    };
    ask();
    btn.addEventListener('click', ask);
    save.addEventListener('click', () => {
      if (downloads) {
        downloads.save({ filename: mdName(), data: fresh() }).then(
          () => say('Saved.'),
          (e) => say(e && e.code === 'declined' ? 'Not saved.' : 'This view cannot save the file. Use Copy.'),
        );
        return;
      }
      if (viewer()) return say('This view cannot save the file. Use Copy.');
      const url = URL.createObjectURL(new Blob([fresh()], { type: 'text/markdown' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = mdName();
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    return { btn, panel };
  }

  // ---------- brand bar ----------
  function brandBar() {
    const sheet = document.querySelector('main.sheet');
    if (!sheet || sheet.querySelector(':scope > .brand')) return;
    const bar = document.createElement('div');
    bar.className = 'brand';
    bar.dataset.md = 'skip';
    const logo = document.createElement('span');
    logo.className = 'brand-logo';
    logo.innerHTML = data.brand || ''; // built by the CLI from the livery; the logo SVG is sanitised there
    const tools = document.createElement('span');
    tools.className = 'brand-tools';
    const md = markdownView(sheet);
    if (md) tools.append(md.btn);
    tools.append(themeButton());
    bar.append(logo, tools);
    sheet.prepend(bar);
    if (md) bar.after(md.panel);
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
