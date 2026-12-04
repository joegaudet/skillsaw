// The viewer of the knowledge base bundle. `skillsaw publish tree` puts this file in the bundle.
// It draws the tree from script#sk-viewer, and shows one page in a frame, by the hash:
// #<page link> opens a page, and #<page link>--<id> opens a part of it. An empty hash opens the
// overview. A page in the frame runs in embed mode (?kb=1) and tells the viewer where it is.
;(() => {
  const el = document.getElementById('sk-viewer')
  let data
  try {
    data = JSON.parse(el ? el.textContent : '')
  } catch (e) {
    return
  }
  const root = document.documentElement
  const docs = []
  for (const g of data.groups) for (const p of g.projects) for (const d of p.docs) docs.push(d)
  const pages = docs.concat(data.indexes)
  const byPath = new Map(pages.map(p => [p.path, p]))
  const make = (tag, cls, text) => {
    const n = document.createElement(tag)
    if (cls) n.className = cls
    if (text) n.textContent = text
    return n
  }
  const theme = () => (root.dataset.theme === 'dark' || (!root.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light')

  // The route of a hash: the page with the longest link that the hash starts with, and the part.
  function route(hash) {
    const h = decodeURIComponent(hash.replace(/^#/, ''))
    if (!h) return { page: null, part: '' }
    let best = null
    for (const p of pages)
      if ((h === p.link || h.startsWith(p.link + '--')) && (!best || p.link.length > best.link.length)) best = p
    if (best) return { page: best, part: h.slice(best.link.length + 2) }
    return { page: null, part: h, missing: true }
  }

  const nav = document.querySelector('.kbv-tree')
  const stage = document.querySelector('.kbv-stage')
  const links = new Map()
  function drawTree() {
    for (const g of data.groups) {
      if (!g.projects.length) continue
      const box = make('div', 'kbv-group')
      box.append(make('p', 'kbv-group-title', g.title || 'Not placed'))
      const list = make('ul')
      for (const p of g.projects) {
        const stack = [list]
        for (const d of p.docs) {
          while (stack.length > d.depth + 1) stack.pop()
          const li = make('li')
          const a = make('a', '', d.title)
          a.href = '#' + d.link
          links.set(d.key, a)
          li.append(a)
          stack[stack.length - 1].append(li)
          const sub = make('ul')
          li.append(sub)
          stack.push(sub)
        }
      }
      box.append(list)
      nav.append(box)
    }
    for (const n of nav.querySelectorAll('ul:empty')) n.remove()
  }

  const frame = make('iframe')
  frame.title = data.title
  stage.append(frame)
  let shown = ''
  function show() {
    const r = route(location.hash)
    const path = r.page ? r.page.path : data.overview
    const src = path + '?kb=1&theme=' + theme() + (r.part ? '#' + encodeURIComponent(r.part) : '')
    for (const [key, a] of links) {
      if (r.page && key === r.page.key) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    }
    document.title = r.page ? r.page.title + ' · ' + data.title : data.title
    if (src === shown) return
    shown = src
    frame.src = src
  }

  // A message counts only from the frame of the viewer.
  addEventListener('message', e => {
    const m = e.data
    if (e.source !== frame.contentWindow || !m || m.skillsawKb !== 1 || typeof m.type !== 'string') return
    if (m.type === 'nav' && typeof m.path === 'string') {
      const page = [...byPath.values()].find(p => m.path.endsWith('/' + p.path))
      if (!page && !m.path.endsWith('/' + data.overview)) return
      const part = typeof m.part === 'string' ? m.part : ''
      const next = page ? '#' + page.link + (part ? '--' + part : '') : part ? '#' + part : ''
      if (next !== location.hash) location.hash = next
    } else if (m.type === 'open' && typeof m.href === 'string' && /^https?:/.test(m.href)) {
      window.open(m.href, '_blank', 'noopener')
    }
  })
  document.addEventListener('skillsaw:theme', () => {
    if (frame.contentWindow) frame.contentWindow.postMessage({ skillsawKb: 1, type: 'theme', theme: theme() }, '*')
  })
  addEventListener('hashchange', show)
  drawTree()
  show()
})()
