// Tests for the site build: the generated parts of the pages, and that site/ is up to date.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { check } from './workbench-footer/footer.mjs'
import {
  build,
  chatView,
  configKeys,
  dataUri,
  footer,
  inline,
  interviewView,
  markdown,
  reviewThread,
  reviewView,
  starterRows,
  starterSection,
} from './build-site.mjs'

const esc = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

describe('inline', () => {
  it('escapes HTML and makes code from backticks', () => {
    assert.equal(inline('a `b<c>` & <d>'), 'a <code>b&lt;c&gt;</code> &amp; &lt;d&gt;')
  })
})

describe('inline: the HTML of a review body that GitHub renders', () => {
  it('makes a link, and keeps <sub> and <br> only', () => {
    assert.equal(
      inline('<sub>[Jobs](https://x.example/a?b=1&c=2) › Round 2</sub>'),
      '<sub><a href="https://x.example/a?b=1&amp;c=2">Jobs</a> › Round 2</sub>',
    )
    assert.equal(inline('a<br>Remediation: b'), 'a<br>Remediation: b')
    assert.equal(
      inline('<script>x</script> [a](javascript:x)'),
      '&lt;script&gt;x&lt;/script&gt; [a](javascript:x)',
    )
    assert.equal(inline('`[a](https://x.example)`'), '<code>[a](https://x.example)</code>')
  })
})

describe('markdown', () => {
  it('renders a details block and a rule, as GitHub does', () => {
    const html = markdown(
      [
        '<details><summary>Notes (1) · Gates (2)</summary>',
        '',
        '#### Notes',
        '',
        '- A note.',
        '',
        '</details>',
        '',
        '---',
        '',
        '<sub>An AI agent wrote this review.</sub>',
      ].join('\n'),
    )
    assert.match(html, /<details><summary>Notes \(1\) · Gates \(2\)<\/summary>\n<h4>Notes<\/h4>/)
    assert.match(html, /<li>A note\.<\/li>\n<\/ul>\n<\/details>\n<hr>\n<p><sub>An AI agent/)
  })

  it('shows no HTML comment line, as GitHub does: the polish marker stays hidden', () => {
    const html = markdown(
      ['<!-- skillsaw:polish {"round":1} -->', '', '### 🪚 Polish round 1'].join('\n'),
    )
    assert.equal(html, '<h4>🪚 Polish round 1</h4>')
  })

  it('renders a heading, a paragraph, a task list and a table', () => {
    const html = markdown(
      [
        '### Round 1',
        '',
        'One line',
        'and the next.',
        '',
        '- [x] done `cmd`',
        '- [ ] open,',
        '      second line',
        '',
        '| # | Finding |',
        '|---|---------|',
        '| 1 | A **bold** `x` |',
      ].join('\n'),
    )
    assert.match(html, /<h4>Round 1<\/h4>/)
    assert.match(html, /<p>One line and the next\.<\/p>/)
    assert.match(html, /<li class="task done">done <code>cmd<\/code><\/li>/)
    assert.match(html, /<li class="task">open, second line<\/li>/)
    assert.match(html, /<th>Finding<\/th>/)
    assert.match(html, /<td>A <strong>bold<\/strong> <code>x<\/code><\/td>/)
  })
})

describe('interviewView', () => {
  const view = interviewView({
    skill: 'x',
    request: 'Plan `it`',
    found: [{ question: 'Who?', answer: 'Developers.', source: 'README.md:37' }],
    skipped: [{ question: 'A flag?', why: 'No flag system.' }],
    asked: [
      {
        header: 'Scope',
        question: 'What is out?',
        options: [
          { label: 'A', description: 'First.', recommended: true },
          { label: 'B (Recommended)', description: 'Second.', recommended: false },
        ],
        answer: 'All runners',
        freeText: true,
        effect: 'The next question changed.',
      },
      {
        question: 'Which one?',
        options: [
          { label: 'A', description: 'First.', recommended: true },
          { label: 'B', description: 'Second.', recommended: false },
        ],
        answer: 'B',
        recommendedAsShown: 'B',
        note: 'Asked later.',
      },
    ],
    assumptions: ['No date.'],
  })

  it('shows the request, the counts and each part', () => {
    assert.match(view, /Plan <code>it<\/code>/)
    assert.match(view, /Found <span class="count">1<\/span>/)
    assert.match(view, /README\.md:37/)
    assert.match(view, /No flag system\./)
    assert.match(view, /No date\./)
  })

  it('shows a free-text answer as text, with its effect', () => {
    assert.match(view, /class="opt other is-chosen"[\s\S]*All runners/)
    assert.match(view, /The next question changed\./)
  })

  it('marks the option that was recommended when the user saw the question', () => {
    const second = view.slice(view.indexOf('Which one?'))
    assert.match(second, /<li class="opt"[^>]*>[\s\S]*?<strong>A<\/strong>/)
    assert.match(second, /<li class="opt is-rec is-chosen"[^>]*>[\s\S]*?<strong>B<\/strong>/)
    assert.match(second, /Asked later\./)
  })
})

describe('interviewView, with no recorded options', () => {
  const view = interviewView({
    skill: 'y',
    request: 'R',
    found: [],
    skipped: [],
    asked: [{ question: 'Approve?', answer: 'Approve as is' }],
    assumptions: [],
  })

  it('shows the answer as chosen and says that the options are not recorded', () => {
    assert.match(view, /class="opt is-chosen"[\s\S]*Approve as is/)
    assert.match(view, /options of this question are not recorded/)
    assert.doesNotMatch(view, /The maintainer typed this answer/)
    assert.doesNotMatch(view, /The first option is the recommended one/)
    assert.match(view, /The run did not record their options/)
  })
})

describe('chatView', () => {
  const run = {
    skill: 'x',
    request: 'Plan `it`',
    found: [
      { question: 'Who?', answer: 'Developers.', source: 'README.md:37' },
      { question: 'Data?', answer: 'No <db>.', source: 'src' },
      { question: 'Infra?', answer: 'No.', source: 'ci' },
      { question: 'Owner?', answer: 'Sam.', source: 'git log' },
    ],
    skipped: [{ question: 'Flag?', why: 'No flag system.' }],
    asked: [
      {
        header: 'Scope',
        question: 'What is out?',
        options: [
          { label: 'A', description: 'First.', recommended: true },
          { label: 'B', description: 'Second.', recommended: false },
        ],
        answer: 'All runners',
        freeText: true,
        effect: 'The next question changed.',
      },
      {
        question: 'Which one?',
        options: [
          { label: 'A', description: 'First.', recommended: true },
          { label: 'B', description: 'Second.', recommended: false },
        ],
        answer: 'A',
      },
      { question: 'Approve?', answer: 'Approve as is' },
    ],
    assumptions: ['No date.', 'No flag.'],
  }
  const view = chatView(run)
  const messages = [...view.matchAll(/<li class="msg ([a-z -]+)"/g)].map(m => m[1])

  it('is one chat that site.js plays, and that shows in full with no script', () => {
    assert.match(view, /^<figure class="chat" data-chat/)
    assert.match(view, /\/skillsaw:x/)
    assert.match(
      view,
      /<button[^>]*data-chat-play hidden>/,
      'the button shows only with the script',
    )
    assert.doesNotMatch(view, /<li[^>]*\shidden/, 'no message is hidden in the HTML')
  })

  it('starts with the request of the user and the answers that the agent found', () => {
    assert.deepEqual(messages.slice(0, 3), ['user', 'agent', 'agent'])
    assert.match(view, /Plan <code>it<\/code>/)
    assert.match(view, /4 answers in the repo/)
    assert.match(view, /No &lt;db&gt;\./)
    assert.match(view, /and 1 more/)
    assert.match(view, /1 question/)
    assert.match(view, /No flag system\./)
  })

  it('asks each question with its options, then gives the answer of the user', () => {
    const first = view.slice(view.indexOf('What is out?'))
    assert.match(first, /<li class="chat-opt is-rec"[^>]*>[\s\S]*?A[\s\S]*?Recommended/)
    assert.match(first, /<li class="msg user is-typed"[\s\S]*?All runners/)
    assert.match(first, /The next question changed\./)
    const second = view.slice(view.indexOf('Which one?'))
    assert.match(second, /<li class="chat-opt is-rec" data-chosen>/)
    assert.match(second, /<li class="msg user"[^>]*><p>A<\/p>/)
  })

  it('gives an answer with no recorded options as a plain answer', () => {
    const third = view.slice(view.indexOf('Approve?'))
    assert.doesNotMatch(third.slice(0, third.indexOf('</li>')), /class="chat-opts"/)
    assert.match(third, /<li class="msg user"[^>]*><p>Approve as is<\/p>/)
  })

  it('ends with the assumptions and the page', () => {
    assert.match(messages.at(-1), /agent/)
    assert.match(view.slice(view.lastIndexOf('<li class="msg')), /2 assumptions/)
  })

  it('says that the agent asked nothing when a caller gave each answer', () => {
    const quiet = chatView({ ...run, asked: [] })
    assert.match(quiet, /I asked nothing/)
  })
})

describe('reviewView', () => {
  const comment = (path, line, text) => ({
    path,
    line,
    side: 'RIGHT',
    body: `🧹 **Simplify** · 🟡 Nit · level medium\n\n${text}`,
  })
  const plan = {
    review: {
      commit_id: 'abc',
      event: 'COMMENT',
      body: [
        '### 🪚 Polish round 1 of 2 · level medium',
        '',
        'The quality report: https://ember-workbench.dev/skillsaw/examples/q/index.html',
      ].join('\n'),
      comments: [1, 2, 3, 4, 5, 6].map(n => comment(`src/f${n}.ts`, n * 10, `Finding <${n}>.`)),
    },
    replies: [
      { comment: 1, path: 'src/f2.ts', line: 20, body: '**✅ Fixed** in `d1`\n\nThe fix.' },
      { comment: 0, path: 'src/f1.ts', line: 10, body: '**⏸️ Not fixed**\n\nBelow the level.' },
    ],
  }
  const html = reviewView(plan)

  it('renders the review body as Markdown, with the report as a link in the site', () => {
    assert.match(html, /<h4>🪚 Polish round 1 of 2 · level medium<\/h4>/)
    assert.match(html, /<a href="\.\.\/examples\/q\/index\.html">examples\/q\/index\.html<\/a>/)
    assert.doesNotMatch(html, /href="https:/)
  })

  it('points a Markdown link to the report into the site too', () => {
    const body =
      '| Report |\n|---|\n| [Round 2](https://ember-workbench.dev/skillsaw/examples/q/index.html) |'
    const view = reviewView({ ...plan, review: { ...plan.review, body } })
    assert.match(view, /<td><a href="\.\.\/examples\/q\/index\.html">Round 2<\/a><\/td>/)
    assert.doesNotMatch(view, /href="https:/)
  })

  it('gives one thread for each comment, with its file, its line and its text', () => {
    assert.equal(html.match(/<li class="thread">/g).length, 6)
    assert.match(html, /<code>src\/f3\.ts<\/code> line 30/)
    assert.match(html, /<strong>Simplify<\/strong> · 🟡 Nit/)
    assert.match(html, /Finding &lt;3&gt;\./)
  })

  it('puts each reply below the comment that it answers', () => {
    const first = html.slice(html.indexOf('src/f1.ts'), html.indexOf('src/f2.ts'))
    assert.match(first, /class="thread-msg reply md"[\s\S]*Not fixed/)
    const second = html.slice(html.indexOf('src/f2.ts'), html.indexOf('src/f3.ts'))
    assert.match(second, /class="thread-msg reply md"[\s\S]*Fixed<\/strong> in <code>d1<\/code>/)
    const third = html.slice(html.indexOf('src/f3.ts'), html.indexOf('src/f4.ts'))
    assert.doesNotMatch(third, /reply/)
  })

  it('shows four threads, and the others in a details element', () => {
    const [open, more] = html.split('<details')
    assert.equal(open.match(/<li class="thread">/g).length, 4)
    assert.match(more, /<summary>The other 2 comments<\/summary>/)
    assert.match(more, /<ol class="threads" start="5">/)
  })

  it('gives one thread alone, for a page that shows one example', () => {
    const one = reviewThread(plan, 1)
    assert.equal(one.match(/<li class="thread">/g).length, 1)
    assert.match(one, /src\/f2\.ts<\/code> line 20[\s\S]*Finding &lt;2&gt;[\s\S]*The fix\./)
  })

  it('has no details element with four comments or fewer', () => {
    const short = {
      ...plan,
      review: { ...plan.review, comments: plan.review.comments.slice(0, 4) },
    }
    assert.doesNotMatch(reviewView(short), /<details/)
  })
})

describe('dataUri', () => {
  it('gives a base64 data URI with the media type of the file', () => {
    assert.equal(dataUri('a.vtt', Buffer.from('WEBVTT')), 'data:text/vtt;base64,V0VCVlRU')
  })
})

describe('configKeys', () => {
  it('gives the rows of the keys that start with a prefix', () => {
    const readme = [
      '## Config keys',
      '',
      '| Key | Default | Meaning | Who reads it |',
      '|-----|---------|---------|--------------|',
      '| `docs.prd` | `docs/prd` | The folder. | CLI |',
      '| `prd.regimes` | `[]` | The regimes. | CLI |',
      '| `pr.base` | main | The base. | Agent |',
      '',
      'Text after the table.',
    ].join('\n')
    const html = configKeys(readme, ['prd.', 'docs.prd'])
    assert.match(html, /docs\.prd/)
    assert.match(html, /prd\.regimes/)
    assert.doesNotMatch(html, /pr\.base/)
  })
})

describe('footer', () => {
  const family = JSON.parse(
    readFileSync(join(root, 'scripts/workbench-footer/family.json'), 'utf8'),
  )
  const html = footer('', 'index.html')
  const guide = footer('../', 'guide/tree.html')

  it('gives the licence and its holder, with the photo of the holder', () => {
    assert.match(
      html,
      /MIT © <a class="wb-holder" href="https:\/\/joegaudet\.com\/"><img src="https:\/\/ember-workbench\.dev\/images\/joe\.webp" alt="" width="22" height="22">Joe Gaudet<\/a>/,
    )
  })

  it('gives the links of the site in the fixed order, each with its file', () => {
    const names = page => {
      const list = /<ul class="wb-links">([\s\S]*?)<\/ul>/.exec(page)[1]
      return [...list.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(m => `${m[2]} ${m[1]}`)
    }
    assert.deepEqual(names(html), [
      'Guide guide/index.html',
      'GitHub https://github.com/joegaudet/skillsaw',
      'npm https://www.npmjs.com/package/@skillsaw/cli',
      'llms.txt llms.txt',
    ])
    assert.deepEqual(names(guide), [
      'Home ../index.html',
      'Guide ../guide/index.html',
      'GitHub https://github.com/joegaudet/skillsaw',
      'npm https://www.npmjs.com/package/@skillsaw/cli',
      'llms.txt ../llms.txt',
    ])
  })

  it('keeps the Workbench badge that the other Workbench sites test for', () => {
    assert.match(
      html,
      /<a href="https:\/\/ember-workbench\.dev\/"[\s\S]*?Part of Ember Workbench<\/a/,
    )
    assert.match(html, /<img\s+src="https:\/\/ember-workbench\.dev\/images\/logo\.svg"\s+alt=""/)
  })

  it('lists each Workbench tool once, in the order of the kit, and marks skillsaw', () => {
    const list = /<ul class="wb-tools">([\s\S]*?)<\/ul>/.exec(html)[1]
    assert.deepEqual(
      [...list.matchAll(/>([^<>]+)<\/a>/g)].map(m => m[1]),
      family.tools.map(t => t.name),
    )
    assert.equal(html.match(/aria-current=/g).length, 1)
    assert.match(html, /<a href="https:\/\/ember-workbench\.dev\/skillsaw\/" aria-current="page">/)
  })

  it('finds the copy of the footer kit current and with no hand edit', () => {
    assert.deepEqual(check(root), [])
  })
})

describe('build', () => {
  const first = build(root)

  it('gives the same bytes when it runs two times', () => {
    assert.deepEqual([...build(root)], [...first])
  })

  it('makes the marketing page, one guide page for each skill, and the site files', () => {
    for (const name of [
      'index.html',
      'guide/index.html',
      'guide/code-quality.html',
      'guide/idea.html',
      'guide/one-pager.html',
      'guide/design-review.html',
      'guide/prd.html',
      'guide/adr.html',
      'guide/configure.html',
      'guide/ticket.html',
      'guide/tickets.html',
      'guide/walkthrough.html',
      'guide/review-guide.html',
      'guide/polish-once.html',
      'guide/polish-loop.html',
      'guide/pr.html',
      'guide/rules.html',
      'guide/switchyard.html',
      'sitemap.xml',
      'llms.txt',
    ])
      assert.ok(first.has(name), name)
    assert.doesNotMatch([...first.values()].join(''), /<!--@/, 'each directive is replaced')
  })

  it('puts review-guide in the Review group after code-quality, in the sitemap and in llms.txt', () => {
    assert.match(
      first.get('guide/index.html'),
      /<li><a href="code-quality\.html">code-quality<\/a><\/li>\n<li><a href="review-guide\.html">review-guide<\/a><\/li>\n<li><a href="polish-once\.html">/,
    )
    const url = 'https://ember-workbench.dev/skillsaw/guide/review-guide.html'
    assert.ok(first.get('sitemap.xml').includes(`<loc>${url}</loc>`))
    assert.ok(first.get('llms.txt').includes(`- [review-guide](${url}): `))
  })

  it('shows the interview of the review-guide run, and names the area review on the polish pages', () => {
    const page = first.get('guide/review-guide.html')
    assert.match(page, /iv-review-guide/)
    // The guide of this repo, from its file: the frontmatter as it is, and the text as a page.
    assert.match(page, /<span class="tok-cmd">name:<\/span> skill-text/)
    assert.match(page, /<h5>The interview<\/h5>/)
    assert.match(page, /<strong>Must:<\/strong> A skill calls the CLI as <code>npx @skillsaw\/cli/)
    for (const name of ['guide/polish-once.html', 'guide/polish-loop.html'])
      assert.match(first.get(name), /<a href="review-guide\.html">/, name)
    assert.match(first.get('index.html'), /href="guide\/review-guide\.html"/)
  })

  it('shows the section form, the nested REVIEW.md and the six starters on the review-guide page', () => {
    const page = first.get('guide/review-guide.html')
    for (const id of ['sections', 'nested', 'starters'])
      assert.match(page, new RegExp(`<h2 id="${id}">`), id)
    // The table of the starters comes from the files of skills/review-guide/starters.
    const rows = starterRows(root)
    assert.deepEqual(
      rows.map(r => r.name),
      ['django', 'django-migrations', 'rails', 'rails-migrations', 'ember', 'react'],
    )
    for (const { name, sections } of rows) {
      assert.match(page, new RegExp(`<td><code>${name}</code></td>`), name)
      assert.ok(sections.length > 2, name)
      for (const section of sections) assert.ok(page.includes(esc(section)), `${name}: ${section}`)
    }
    assert.ok(rows[0].sections.includes('Object access by id (Important)'))
    // One section of a starter is the example: its heading with the severity, and its two lists.
    assert.match(page, /<h5>Object access by id \(Important\)<\/h5>/)
    assert.match(page, /<p>Flag:<\/p>\n<ul>\n<li>An endpoint, a task or a serializer field/)
    assert.match(page, /<p>Do not flag:<\/p>\n<ul>\n<li>A view that uses a base queryset/)
    assert.match(page, /starter=django/)
    assert.match(first.get('llms.txt'), /\[review-guide\]\([^)]+\): .*starter/)
  })

  it('refuses a starter section that does not exist', () => {
    assert.throws(() => starterSection(root, 'django', 'No such section'), /no section/)
  })

  it('finds the committed site up to date: run `pnpm site` if this fails', () => {
    for (const [name, text] of first) {
      const file = join(root, 'site', name)
      assert.ok(existsSync(file), `site/${name} is missing`)
      assert.ok(readFileSync(file, 'utf8') === text, `site/${name} is not up to date`)
    }
  })

  it('highlights each code block of each page, and loads no highlighter in the browser', () => {
    for (const [name, html] of first) {
      if (!name.endsWith('.html')) continue
      const blocks = [...html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map(m => m[1])
      for (const block of blocks) assert.match(block, /<span class="tok-cmd">/, `${name}: ${block}`)
      const scripts = [...html.matchAll(/<script\b[^>]*\ssrc="([^"]*)"/g)].map(m => m[1])
      assert.deepEqual(scripts, [`${name.includes('/') ? '../' : ''}site.js`], name)
    }
  })

  it('highlights the commands of a run after the prompt, and keeps the notes as comments', () => {
    const html = first.get('guide/code-quality.html')
    assert.match(
      html,
      /<span class="p" aria-hidden="true">\$ <\/span><span class="tok-cmd">skillsaw<\/span> livery set <span class="tok-flag">--name<\/span> <span class="tok-str">"Switchyard"<\/span> <span class="tok-flag">--accent<\/span> <span class="tok-str">'#4f46e5'<\/span>/,
    )
    assert.match(
      html,
      /<span class="tok-cmd">skillsaw<\/span> quality doctor<span class="c">   # before the install/,
    )
  })

  it('shows a --- line of a run as a note, with no prompt', () => {
    const html = first.get('guide/walkthrough.html')
    assert.match(html, /\n<span class="c">--- 2026-12-02, with the fixed CLI/)
  })

  it('keeps the livery command a highlighted command that site.js can change', () => {
    assert.match(
      first.get('index.html'),
      /<code data-livery-command><span class="tok-cmd">npx<\/span> @skillsaw\/cli livery set <span class="tok-flag">--name<\/span> <span class="tok-str">"Acme"<\/span> <span class="tok-flag">--accent<\/span> <span class="tok-str">"#0ea5e9"<\/span><\/code>/,
    )
  })

  it('puts the same footer on the marketing page and on each guide page', () => {
    const footers = [...first]
      .filter(([name]) => name.endsWith('.html'))
      .map(([name, text]) => [name, /<footer[\s\S]*?<\/footer>/.exec(text)?.[0]])
    for (const [name, html] of footers) {
      const up = name.includes('/') ? '../' : ''
      assert.equal(html, footer(up, name), name)
    }
  })
})
