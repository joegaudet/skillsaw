// skillsaw base runtime. `skillsaw <kind> build` inlines this file into each artifact.
// It adds the top bar (logo, crumbs, search, light / dark toggle), the tree or contents rail and the tabs.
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

  // ---------- the frame: one top bar and the tree of pages ----------
  // `tree build` writes the crumbs and the tree (script.sk-nav) into each page. With them, the
  // top bar has the logo, the crumbs, a search of the tree and the theme button, and nav.toc has
  // the tree with the sections of this page under it. With no tree, nav.toc lists the sections.
  const navData = (() => {
    const el = document.querySelector('script.sk-nav');
    try { return el ? JSON.parse(el.textContent) : null; } catch (e) { return null; }
  })();
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  };

  function topBar() {
    if (document.querySelector('.sk-top')) return null;
    const bar = make('header', 'sk-top');
    // data.brand is built by the CLI from the livery; the logo SVG is sanitised there.
    const brand = document.createElement('template');
    brand.innerHTML = data.brand || '';
    const mark = brand.content.querySelector('.brand-mark');
    const home = (cls) => {
      const el = make(navData ? 'a' : 'span', cls);
      if (navData) el.href = navData.kb;
      return el;
    };
    if (mark) {
      const logo = home('brand-logo');
      logo.append(mark);
      if (navData) logo.setAttribute('aria-label', (data.name || 'Knowledge base') + ': knowledge base');
      bar.append(logo);
    }
    // The wordmark, with the crumbs on a line under it. With no crumbs, it is centred on the mark.
    const id = make('div', 'sk-id');
    if (data.name) id.append(Object.assign(home('sk-wordmark'), { textContent: data.name }));
    const crumbs = document.querySelector('nav.sk-crumbs');
    if (crumbs && crumbs.querySelector('li')) id.append(crumbs);
    else if (crumbs) crumbs.remove();
    if (id.children.length) bar.append(id);
    const tools = make('div', 'sk-tools');
    let search = null;
    if (navData) {
      search = make('input');
      search.type = 'search';
      search.placeholder = 'Search pages';
      search.setAttribute('aria-label', 'Search pages');
      tools.append(search);
    }
    tools.append(themeButton());
    bar.append(tools);
    document.body.prepend(bar);
    return search;
  }

  function sectionLinks() {
    const heads = [...document.querySelectorAll('main.sheet section[id] > h2')];
    return heads.map((h) => { const a = make('a', '', h.textContent); a.href = '#' + h.parentElement.id; return { a, h }; });
  }

  function railSpy(pairs) {
    if (!pairs.length || !('IntersectionObserver' in window)) return;
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
      const first = pairs.findIndex((p) => seen.has(p.h.parentElement));
      pairs.forEach((p, i) => p.a.classList.toggle('on', i === first));
    }, { rootMargin: '-10% 0px -60% 0px' });
    pairs.forEach((p) => io.observe(p.h.parentElement));
  }

  function tree(nav, search) {
    const onKb = navData.here === 'tree';
    const pairs = onKb ? [] : sectionLinks();
    const list = make('ul', 'sk-tree');
    for (const g of navData.groups) {
      const gi = make('li', 'sk-group');
      const head = make('div', 'sk-group-title', g.title);
      const projects = make('ul');
      for (const p of g.projects) {
        const pi = make('li', 'sk-project');
        const pa = make('a', 'sk-project-link', p.title);
        pa.href = p.href;
        pi.dataset.text = p.title.toLowerCase();
        const docs = make('ul');
        for (const d of p.docs) {
          const di = make('li', 'sk-doc');
          di.dataset.text = (d.label + ' ' + d.title).toLowerCase();
          const da = make('a');
          da.href = d.href;
          da.append(make('b', '', d.label), document.createTextNode(d.title));
          di.append(da);
          if (d.key === navData.here) {
            da.setAttribute('aria-current', 'page');
            if (pairs.length) {
              const secs = make('div', 'sk-sections');
              pairs.forEach((x) => secs.append(x.a));
              di.append(secs);
            }
          }
          docs.append(di);
        }
        pi.append(pa, docs);
        projects.append(pi);
      }
      gi.append(head, projects);
      list.append(gi);
    }
    const more = make('li', 'sk-group');
    const feed = make('a', 'sk-project-link', "What's new");
    feed.href = (onKb ? '' : navData.kb) + '#whats-new';
    more.append(feed);
    list.append(more);
    nav.append(list);
    railSpy(pairs);
    if (!search) return;
    search.addEventListener('input', () => {
      const t = search.value.trim().toLowerCase();
      for (const p of nav.querySelectorAll('li.sk-project')) {
        let any = false;
        for (const d of p.querySelectorAll('li.sk-doc')) {
          d.hidden = Boolean(t) && !d.dataset.text.includes(t) && !p.dataset.text.includes(t);
          if (!d.hidden) any = true;
        }
        p.hidden = Boolean(t) && !any && !p.dataset.text.includes(t);
      }
      for (const g of nav.querySelectorAll('li.sk-group')) {
        const ps = g.querySelectorAll('li.sk-project');
        if (ps.length) g.hidden = ![...ps].some((p) => !p.hidden);
      }
    });
  }

  function contents(search) {
    const nav = document.querySelector('nav.toc');
    if (!nav || nav.children.length) return;
    if (navData) return tree(nav, search);
    const pairs = sectionLinks();
    if (!pairs.length) return;
    nav.append(make('div', 'overline', 'Contents'));
    pairs.forEach((p) => nav.append(p.a));
    railSpy(pairs);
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

  const start = () => { contents(topBar()); tabs(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
