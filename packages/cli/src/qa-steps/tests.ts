// The tests of the checks of a Q/A steps page. A check names its test with
// `data-test="<path>#<test name>"` (or `data-test="manual"`). A test that is not in the repo yet
// keeps its suggested code in `<script type="text/x-suggested-test">` in the card. The build puts
// a status pill in the h3, the GIF of the run and a fold with the test into each card, and the
// summary into `section#tests`, each between `sk-test` markers, so a second build gives the same page.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { decodeEntities } from '../core/html'
import {
  renderFold,
  renderPill,
  renderShot,
  renderSummary,
  resolveTest,
  type RunFile,
  type TestView,
} from '../tests/render'
import { parseRef } from '../tests/ref'
import type { RunItem } from '../tests/run'

const CARD = /<article\b[^>]*\bclass="check\b[^"]*"[^>]*>[\s\S]*?<\/article>/g
const GENERATED = /<!-- sk-test -->[\s\S]*?<!-- \/sk-test -->/g
const SUMMARY = /<!-- sk-tests -->[\s\S]*?<!-- \/sk-tests -->/
const SUGGESTED = /<script type="text\/x-suggested-test">([\s\S]*?)<\/script>/

const attrOf = (tag: string, name: string) => {
  const v = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]
  return v === undefined ? undefined : decodeEntities(v)
}
const wrap = (html: string) => (html ? `<!-- sk-test -->${html}<!-- /sk-test -->` : '')

interface Card {
  html: string
  id: string
  ref: string | undefined
  suggested: string | undefined
}

function cardsOf(text: string): Card[] {
  return [...text.matchAll(CARD)].map(m => {
    const open = /^<article\b[^>]*>/.exec(m[0])![0]
    return {
      html: m[0],
      id: attrOf(open, 'id') ?? '',
      ref: attrOf(open, 'data-test'),
      suggested: SUGGESTED.exec(m[0])?.[1],
    }
  })
}

/** The run of the page, from run.json beside it. */
function readRun(dir: string): RunFile | undefined {
  const file = join(dir, 'run.json')
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as RunFile) : undefined
}

/** True when the page uses tests: a check has data-test, or the page has a Tests section. */
const usesTests = (text: string, cards: Card[]) =>
  cards.some(c => c.ref !== undefined) || /<section id="tests">/.test(text)

/** The tests that `--run` runs: each check with a ref. */
export function qaRunItems(text: string): RunItem[] {
  return cardsOf(text).flatMap(c => (c.ref === undefined ? [] : [{ id: c.id, ref: c.ref }]))
}

/** One card with its generated parts made again from `v`. */
function buildCard(card: Card, v: TestView): string {
  let html = card.html
    .replace(GENERATED, '')
    .replace(/(<article\b[^>]*\bclass="check)( has-shot)?/, '$1')
  if (v.gif) html = html.replace(/(<article\b[^>]*\bclass="check)/, '$1 has-shot')
  html = html.replace('</h3>', `${wrap(renderPill(v))}</h3>`)
  const body = wrap(renderShot(v) + renderFold(v))
  const at = html.indexOf('<div class="result"')
  return at < 0
    ? html.replace(/<\/article>$/, `${body}</article>`)
    : html.slice(0, at) + body + html.slice(at)
}

/**
 * The page with the tests of its checks and its Tests section made again. A page with no
 * data-test and no Tests section does not change. A bad ref is left for `check` to report.
 */
export function applyQaTests(text: string, root: string, dir: string): string {
  const cards = cardsOf(text)
  if (!usesTests(text, cards)) return text
  const run = readRun(dir)
  const views: TestView[] = []
  let out = text
  for (const card of cards) {
    if (card.ref === undefined) continue
    let v: TestView
    try {
      v = resolveTest(root, card.id, card.ref, card.suggested, run)
    } catch {
      continue
    }
    views.push(v)
    out = out.replace(card.html, () => buildCard(card, v))
  }
  const summary = renderSummary(views, run, 'checks', cards.length, root)
  if (SUMMARY.test(out)) return out.replace(SUMMARY, () => summary)
  return out.replace(/(<section id="tests">\s*<h2>[^<]*<\/h2>)/, (_, h) => `${h}\n${summary}`)
}

/** The problems of the tests of the checks: a bad ref, or a test that is not found. */
export function qaTestErrors(text: string, root: string): string[] {
  const errors: string[] = []
  for (const c of cardsOf(text)) {
    if (c.ref === undefined) continue
    let v: TestView
    try {
      v = resolveTest(root, c.id, c.ref, c.suggested, undefined)
    } catch (e) {
      errors.push(`${c.id}: ${(e as Error).message}`)
      continue
    }
    if (v.status === 'missing') {
      const ref = parseRef(c.ref) as { path: string; name: string }
      errors.push(
        `${c.id}: ${ref.path} has no test "${ref.name}"; write the test, or put a suggested test in <script type="text/x-suggested-test">`,
      )
    }
  }
  return errors
}

/** The warnings: each check with no test, when the page uses tests. */
export function qaTestWarnings(text: string): string[] {
  const cards = cardsOf(text)
  if (!usesTests(text, cards)) return []
  return cards
    .filter(c => c.ref === undefined)
    .map(c => `${c.id} has no test: add data-test="<path>#<test name>", or data-test="manual"`)
}
