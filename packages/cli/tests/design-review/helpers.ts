import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { newOnePager, newUi } from '../../src/one-pager/one-pager'
import { newPrd } from '../../src/prd/new'
import type { IO } from '../../src/core/command'
import type { Review } from '../../src/design-review/core'

/** A temp repo with one source file of three lines and one mock-up page. */
export function makeRepo(): string {
  const root = mkdtempSync(join(tmpdir(), 'skillsaw-dr-'))
  mkdirSync(join(root, 'src'))
  writeFileSync(join(root, 'src/app.ts'), 'one\ntwo\nthree\n')
  mkdirSync(join(root, 'mock'))
  writeFileSync(join(root, 'mock/a.html'), '<!doctype html><title>A</title><p>A</p>')
  writeFileSync(join(root, 'mock/b.html'), '<!doctype html><title>B</title><p>B</p>')
  return root
}

export function io(cwd: string): IO & { lines: string[]; errors: string[] } {
  const lines: string[] = []
  const errors: string[] = []
  return { cwd, lines, errors, out: l => lines.push(l), err: l => errors.push(l) }
}

/** A review with one compare step of two mock-ups and one text step. */
export function sample(over: Partial<Review> = {}): Review {
  return {
    title: 'Hold shelf',
    purpose: 'Choose the layout of the hold shelf.',
    owner: 'Sam Rivera',
    status: 'draft',
    rounds: [],
    steps: [
      {
        id: 'shelf',
        section: 'Screens',
        type: 'compare',
        title: 'The shelf list',
        prompt: 'Which list is easier to scan?',
        reason: 'Staff scan the list many times each day.',
        evidence: [{ ref: 'src/app.ts:2' }],
        variants: [
          { key: 'now', label: 'Now', stage: { kind: 'mockup', src: '../../../mock/a.html' } },
          {
            key: 'proposed',
            label: 'Proposed',
            stage: { kind: 'mockup', src: '../../../mock/b.html#view=grid' },
          },
        ],
      },
      {
        id: 'words',
        section: 'Other',
        type: 'text',
        title: 'Anything else',
        prompt: 'What did we miss?',
        variants: [],
      },
    ],
    interview: [{ question: 'Who reviews?', answer: 'Staff leads.', source: 'User' }],
    changelog: [{ date: '2026-12-02', author: 'Sam Rivera (agent)', change: 'Drafted.' }],
    ...over,
  }
}

/** Writes `review.json` into `docs/design-reviews/2026-12-02-shelf` and returns the folder. */
export function writeSample(root: string, review: Review = sample()): string {
  const dir = join(root, 'docs/design-reviews/2026-12-02-shelf')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'review.json'), JSON.stringify(review, null, 2) + '\n')
  return dir
}

const OPTIONS = `<tr class="chosen"><td>Shelf by date</td><td>1 day</td><td>Staff know it. <a href="#requirements">Req</a></td></tr>
        <tr class="do-nothing"><td>Do nothing: one list</td><td>None</td><td>Slow.</td></tr>
        <tr><td>Shelf by name</td><td>2 days</td><td>Needs a sort.</td></tr>`

/** A PRD with DEC-1 of three options, and a one-pager with one screen of two mock-ups. */
export function plan(root: string) {
  const op = newOnePager(root, {
    slug: 'shelf',
    title: 'Hold shelf',
    owner: 'Sam',
    date: '2026-12-01',
  })
  const opDir = dirname(op)
  newUi(root, opDir, 'list', 'The list')
  newUi(root, opDir, 'grid', 'The grid')
  const panel = `<section id="examples"><h2>UI examples</h2>
<div class="tabs" data-group="ui"><button data-tab="shelf"><span class="id">1</span>The shelf</button></div>
<div class="tab-panel" data-group="ui" data-tab="shelf">
  <div class="viewer"><div class="viewer-bar"><p class="viewer-say">Two layouts of the shelf.</p>
  <a href="ui/list.html">Open full page</a></div>
  <iframe src="ui/list.html#view=all" title="List"></iframe>
  <iframe src="ui/grid.html" title="Grid"></iframe></div>
</div></section>`
  writeFileSync(
    op,
    readFileSync(op, 'utf8').replace(
      '<section id="codebase">',
      `${panel}\n<section id="codebase">`,
    ),
  )
  const prd = newPrd(root, {
    slug: 'shelf',
    title: 'Hold shelf',
    owner: 'Sam',
    date: '2026-12-01',
    onePager: 'docs/one-pagers/2026-12-01-shelf',
  })
  const text = readFileSync(prd, 'utf8').replace(
    '{{The question, for example "Where do the labels come from?"}}',
    'How do we sort the shelf?',
  )
  const start = text.indexOf('<tbody>', text.indexOf('id="DEC-1"'))
  const end = text.indexOf('</tbody>', start)
  writeFileSync(prd, text.slice(0, start + 7) + OPTIONS + text.slice(end))
  return { op, prd }
}
