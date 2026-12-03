// The filters of the knowledge base. With no script, the full tree shows and the controls stay hidden.
(() => {
  const tree = document.getElementById('tree');
  const bar = tree && tree.querySelector('.kb-controls');
  if (!bar) return;
  bar.hidden = false;
  const q = bar.querySelector('[name=q]');
  const status = bar.querySelector('[name=status]');
  const kind = bar.querySelector('[name=kind]');
  const nodes = [...tree.querySelectorAll('details.kb-node')];
  const childrenOf = n => [...n.querySelectorAll(':scope > .kb-body > .kb-children > details.kb-node')];
  function apply() {
    const t = q.value.trim().toLowerCase();
    const s = status.value;
    const k = kind.value;
    const any = Boolean(t || s || k);
    const hit = n =>
      (!t || n.dataset.text.includes(t)) && (!s || n.dataset.status === s) && (!k || n.dataset.kind === k);
    // Reverse document order: each child before its parent, so an ancestor of a match stays visible.
    for (const n of nodes.slice().reverse()) {
      const self = hit(n);
      const below = childrenOf(n).some(c => !c.hidden);
      n.hidden = !(self || below);
      if (any && below) n.open = true;
    }
    for (const g of tree.querySelectorAll('.kb-group')) g.hidden = !g.querySelector('details.kb-node:not([hidden])');
  }
  for (const el of [q, status, kind]) el.addEventListener('input', apply);
  for (const b of bar.querySelectorAll('button[data-open]'))
    b.addEventListener('click', () => nodes.forEach(n => (n.open = Boolean(b.dataset.open))));
})();
