// The tests of the acceptance criteria of a PRD. A criterion (`ul.ac > li` of an `article.req`)
// names its test with `data-test="<path>#<scenario>"`; a test that is not in the repo yet keeps
// its suggested scenario in `<script type="text/x-suggested-test">` in the criterion. The build
// puts a pill and a fold into each criterion, and the coverage of each requirement into the
// optional `section#tests`, each between `sk-test` markers, so a second build gives the same page.
import { decodeEntities, escapeHtml } from '../core/html'
import { parseRef } from '../tests/ref'
import {
  harnessTable,
  readRun,
  renderFold,
  renderPill,
  resolveTest,
  type RunFile,
  type TestView,
} from '../tests/render'
import type { RunItem } from '../tests/run'

const REQ = /<article\b[^>]*\bclass="req\b[^"]*"[^>]*>[\s\S]*?<\/article>/g
const CRITERION = /<li\b[^>]*>[\s\S]*?<\/li>/g
const GENERATED = /<!-- sk-test -->[\s\S]*?<!-- \/sk-test -->/g
const SUMMARY = /<!-- sk-tests -->[\s\S]*?<!-- \/sk-tests -->/
const SUGGESTED = /<script type="text\/x-suggested-test">([\s\S]*?)<\/script>/

const attrOf = (tag: string, name: string) => {
  const v = new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1]
  return v === undefined ? undefined : decodeEntities(v)
}

interface Criterion {
  html: string
  /** The id of the requirement and the number of the criterion, such as FR-1-2. */
  id: string
  ref: string | undefined
  suggested: string | undefined
}

interface Requirement {
  html: string
  /** The html with no generated block. */
  clean: string
  id: string
  criteria: Criterion[]
}

function requirementsOf(text: string): Requirement[] {
  return [...text.matchAll(REQ)].map(m => {
    const id = attrOf(/^<article\b[^>]*>/.exec(m[0])![0], 'id') ?? ''
    // The fold of a test has lists of its own: read the criteria with no generated block.
    const clean = m[0].replace(GENERATED, '')
    const list = /<ul class="ac">([\s\S]*?)<\/ul>/.exec(clean)?.[1] ?? ''
    const criteria = [...list.matchAll(CRITERION)].map((c, i) => ({
      html: c[0],
      id: `${id}-${i + 1}`,
      ref: attrOf(/^<li\b[^>]*>/.exec(c[0])![0], 'data-test'),
      suggested: SUGGESTED.exec(c[0])?.[1],
    }))
    return { html: m[0], clean, id, criteria }
  })
}

/** True when a criterion names a test. The template has the Tests section, so it does not count. */
const usesTests = (reqs: Requirement[]) => reqs.some(r => r.criteria.some(c => c.ref !== undefined))

function view(root: string, c: Criterion, run: RunFile | undefined): TestView | undefined {
  if (c.ref === undefined) return undefined
  try {
    return resolveTest(root, c.id, c.ref, c.suggested, run)
  } catch {
    return undefined // `check` reports the bad ref.
  }
}

/** The coverage of each requirement: the criteria with a test, and the results. */
function summary(
  reqs: Requirement[],
  views: Map<string, TestView>,
  run: RunFile | undefined,
  root: string,
): string {
  const tested = (r: Requirement) => r.criteria.filter(c => views.has(c.id)).length
  const gaps = reqs.filter(r => tested(r) < r.criteria.length).map(r => r.id)
  const full = reqs.length - gaps.length
  const sentence = gaps.length
    ? `${full} of the ${reqs.length} requirements have a test for each criterion, and ${gaps.length} have a gap.`
    : `Each of the ${reqs.length} requirements has a test for each criterion.`
  const rows = reqs.map(r => {
    const pills = r.criteria
      .map(c => views.get(c.id))
      .filter(v => v !== undefined)
      .map(renderPill)
    return `<tr><td><a href="#${escapeHtml(r.id)}">${escapeHtml(r.id)}</a></td><td>${tested(r)} of ${r.criteria.length}</td><td>${pills.join(' ') || '–'}</td></tr>`
  })
  const when = run
    ? ` The last run was on ${escapeHtml(run.ranAt.slice(0, 10))} at <code>${escapeHtml(run.commit)}</code>.`
    : ' The tests did not run yet.'
  return [
    '<!-- sk-tests -->',
    `<p>${sentence}${when}</p>`,
    '<details class="more"><summary>Show the coverage of each requirement</summary><div class="more-body">',
    `<div class="table-wrap"><table><thead><tr><th>Requirement</th><th>Criteria with a test</th><th>Results</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`,
    harnessTable([...views.values()], root),
    '</div></details>',
    '<!-- /sk-tests -->',
  ].join('\n')
}

/**
 * The PRD with the tests of its criteria and its Tests section made again. A PRD with no
 * `data-test` and no Tests section does not change.
 */
export function applyPrdTests(text: string, root: string, dir: string): string {
  const reqs = requirementsOf(text)
  if (!usesTests(reqs)) return text
  const run = readRun(dir)
  const views = new Map<string, TestView>()
  let out = text
  for (const r of reqs) {
    let html = r.clean
    for (const c of r.criteria) {
      const v = view(root, c, run)
      const made = v
        ? c.html.replace(
            /<\/li>$/,
            `<!-- sk-test -->${renderPill(v)}${renderFold(v)}<!-- /sk-test --></li>`,
          )
        : c.html
      if (v) views.set(c.id, v)
      html = html.replace(c.html, () => made)
    }
    out = out.replace(r.html, () => html)
  }
  if (!SUMMARY.test(out)) return out
  return out.replace(SUMMARY, () => summary(reqs, views, run, root))
}

/** The tests that `build --run` runs: each criterion with a ref. */
export function prdRunItems(text: string): RunItem[] {
  return requirementsOf(text).flatMap(r =>
    r.criteria.flatMap(c => (c.ref === undefined ? [] : [{ id: c.id, ref: c.ref }])),
  )
}

/** The problems of the tests of the criteria: a bad ref, or a test that is not found. */
export function prdTestErrors(text: string, root: string): string[] {
  const errors: string[] = []
  for (const r of requirementsOf(text))
    for (const c of r.criteria) {
      if (c.ref === undefined) continue
      try {
        if (resolveTest(root, c.id, c.ref, c.suggested, undefined).status !== 'missing') continue
        const ref = parseRef(c.ref) as { path: string; name: string }
        errors.push(
          `${r.id}: ${ref.path} has no test "${ref.name}"; write the test, or put a suggested test in <script type="text/x-suggested-test">`,
        )
      } catch (e) {
        errors.push(`${r.id}: ${(e as Error).message}`)
      }
    }
  return errors
}

/** A warning for each FR that ships now with a criterion that has no test, when the PRD has tests. */
export function prdTestWarnings(text: string): string[] {
  const reqs = requirementsOf(text)
  if (!usesTests(reqs)) return []
  return reqs.flatMap(r => {
    const missing = r.criteria.filter(c => c.ref === undefined).length
    if (!r.id.startsWith('FR-') || !missing) return []
    return [
      `${r.id}: ${missing} of ${r.criteria.length} criteria ${missing === 1 ? 'has' : 'have'} no test`,
    ]
  })
}
