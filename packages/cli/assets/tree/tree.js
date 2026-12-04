// The knowledge base: one pane at a time by the #hash, and the search of the tree. With no
// script, all panes show, one after the other.
;(() => {
  const side = document.querySelector('.kb-side')
  const panes = [...document.querySelectorAll('.kb-pane')]
  if (!side || !panes.length) return
  document.body.classList.add('js-kb')
  const links = [...side.querySelectorAll('a[href^="#"]')]
  function show() {
    const id = location.hash.slice(1)
    const pane = panes.find(p => p.id === id) || panes[0]
    for (const p of panes) p.hidden = p !== pane
    for (const a of links) {
      if (a.getAttribute('href') === '#' + pane.id) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    }
  }
  addEventListener('hashchange', show)
  show()
  const q = document.querySelector('.kb-search input')
  if (!q) return
  q.addEventListener('input', () => {
    const t = q.value.trim().toLowerCase()
    for (const li of side.querySelectorAll('li[data-text]')) {
      const hit =
        !t ||
        li.dataset.text.includes(t) ||
        [...li.querySelectorAll('li[data-text]')].some(c => c.dataset.text.includes(t))
      li.hidden = !hit
    }
    for (const g of side.querySelectorAll('details')) {
      g.hidden = !g.querySelector('li[data-text]:not([hidden])')
      if (t) g.open = true
    }
  })
})()
