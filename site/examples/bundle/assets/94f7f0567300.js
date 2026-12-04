// The runtime of a walkthrough page. `skillsaw walkthrough build` inlines this file.
// It opens a screenshot in a lightbox, and it keeps the results of the test script in the
// browser (localStorage) so that the tester can export them or print them.
(() => {
  const wt = document.querySelector('[data-walkthrough]');
  if (!wt) return;

  // ---------- lightbox ----------
  const box = document.createElement('dialog');
  box.className = 'wt-lightbox';
  document.body.append(box);
  box.addEventListener('click', () => box.close());
  wt.addEventListener('click', (e) => {
    const shot = e.target.closest('.wt-shot');
    if (!shot || !box.showModal) return;
    const img = shot.querySelector('img');
    // The image is made here, with its source: an image with no source is a broken image.
    const big = document.createElement('img');
    big.src = img.currentSrc || img.src;
    big.alt = img.alt;
    box.replaceChildren(big);
    box.showModal();
  });

  // ---------- video ----------
  // The player has preload="none": it loads the MP4 only when the user plays it. Git does not keep
  // the MP4, so when it is not there, the note with the command replaces the player.
  const player = wt.querySelector('.wt-player');
  const videoTab = wt.querySelector('.tabs button[data-tab="video"]');
  if (player) {
    const panel = wt.querySelector('.wt-video');
    const chapters = [...panel.querySelectorAll('.wt-chapters li')];
    player.addEventListener('error', () => {
      player.hidden = true;
      panel.querySelector('.wt-video-missing').hidden = false;
    });
    const play = (at) => {
      player.currentTime = at;
      const started = player.play();
      if (started) started.catch(() => {});
    };
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-at]');
      if (b) play(Number(b.dataset.at));
    });
    // The chapter of the current time is marked.
    player.addEventListener('timeupdate', () => {
      const now = player.currentTime;
      let on = -1;
      chapters.forEach((li, i) => { if (Number(li.querySelector('button').dataset.at) <= now + 0.05) on = i; });
      chapters.forEach((li, i) => li.classList.toggle('on', i === on));
    });
    // "Play this step in the video" on a step of the help guide.
    wt.addEventListener('click', (e) => {
      const b = e.target.closest('.wt-play');
      if (!b) return;
      if (videoTab) videoTab.click();
      const li = chapters.find((c) => c.dataset.step === b.dataset.step);
      if (li) play(Number(li.querySelector('button').dataset.at));
      panel.scrollIntoView({ block: 'start' });
    });
  }

  // ---------- results of the test script ----------
  const test = wt.querySelector('.wt-test');
  if (!test) return;
  const KEY = 'skillsaw-walkthrough:' + wt.dataset.walkthrough;
  let state = { tester: '', steps: {} };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved.steps === 'object' && saved.steps) state = { tester: String(saved.tester || ''), steps: saved.steps };
  } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };

  const part = (name) => test.querySelector(`[data-wt="${name}"]`);
  const steps = [...test.querySelectorAll('.wt-step')];
  const entry = (id) => (state.steps[id] ||= { result: '', note: '' });

  function show() {
    const count = { pass: 0, fail: 0, blocked: 0 };
    for (const el of steps) {
      const { result, note } = entry(el.dataset.step);
      el.dataset.result = result;
      el.querySelectorAll('input[type="radio"]').forEach((r) => { r.checked = r.value === result; });
      const field = el.querySelector('input[type="text"]');
      if (field.value !== note) field.value = note;
      if (result in count) count[result]++;
    }
    const done = count.pass + count.fail + count.blocked;
    part('count').textContent = `${done} of ${steps.length} steps done: ${count.pass} pass, ${count.fail} fail, ${count.blocked} blocked`;
    return count;
  }

  test.addEventListener('input', (e) => {
    const el = e.target.closest('.wt-step');
    if (e.target === part('tester')) state.tester = e.target.value;
    else if (!el) return;
    else if (e.target.type === 'radio') entry(el.dataset.step).result = e.target.value;
    else entry(el.dataset.step).note = e.target.value;
    save();
    show();
  });

  const text = (el, sel) => (el.querySelector(sel)?.textContent || '').replace(/\s+/g, ' ').trim();
  function results() {
    const count = show();
    return {
      walkthrough: wt.dataset.walkthrough,
      title: document.title,
      tester: state.tester,
      exported: new Date().toISOString(),
      summary: { ...count, open: steps.length - count.pass - count.fail - count.blocked },
      steps: steps.map((el, i) => ({
        n: i + 1,
        id: el.dataset.step,
        title: text(el, '.wt-title'),
        expected: text(el, '.wt-expected'),
        result: entry(el.dataset.step).result || 'open',
        note: entry(el.dataset.step).note,
      })),
    };
  }

  function download(name, type, body) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type }));
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function asText(r) {
    const s = r.summary;
    return [
      r.title,
      `Tester: ${r.tester || '-'}`,
      `Date: ${r.exported}`,
      `Result: ${s.pass} pass, ${s.fail} fail, ${s.blocked} blocked, ${s.open} open`,
      '',
      ...r.steps.map((x) => `${x.n}. [${x.result.toUpperCase()}] ${x.title}${x.note ? `\n   Note: ${x.note}` : ''}`),
      '',
    ].join('\n');
  }

  const name = () => `${wt.dataset.walkthrough}-results`;
  part('json').addEventListener('click', () => download(name() + '.json', 'application/json', JSON.stringify(results(), null, 2) + '\n'));
  part('text').addEventListener('click', () => download(name() + '.txt', 'text/plain', asText(results())));
  part('print').addEventListener('click', () => window.print());
  part('clear').addEventListener('click', () => {
    if (!window.confirm('Remove the result and the note of each step?')) return;
    state = { tester: state.tester, steps: {} };
    save();
    show();
  });

  part('tester').value = state.tester;
  show();
})();
