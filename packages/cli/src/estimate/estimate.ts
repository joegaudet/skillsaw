// The estimate of an idea or a release one-pager: the guess of the user in days for the build,
// the Q/A and the rollout, on `section#estimate`, and the pages that it depends on, in the
// header cell `dd[data-meta="depends"]`. The build writes a Gantt chart from them: each page
// starts on the date of its folder, or after the end of each page that it depends on.
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, relative, resolve, sep } from 'node:path'
import { UsageError } from '../core/command'
import { escapeHtml, parse, type Node } from '../core/html'

/** The three blocks of a bar, in their order. */
export const BLOCKS = [
  ['build', 'Build'],
  ['qa', 'Q/A'],
  ['rollout', 'Rollout'],
] as const

type Days = Record<(typeof BLOCKS)[number][0], number>

interface Row {
  file: string
  title: string
  days: Days
  start: string
  end: string
}

const OPEN = '<!-- skillsaw:gantt -->'
const CLOSE = '<!-- /skillsaw:gantt -->'
const CHART = /<!-- skillsaw:gantt -->[\s\S]*?<!-- \/skillsaw:gantt -->/
const WHOLE = /^\d+$/
const DAY = 86_400_000

const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10)
const between = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY)
const flat = (text: string) => text.split(/\s+/).filter(Boolean).join(' ')

const metaCell = (doc: Node, name: string) =>
  doc.findAll('dd').find(dd => dd.attrs['data-meta'] === name)

/** The hrefs of the Depends on cell, with no query or fragment. */
export function dependsHrefs(doc: Node): string[] {
  return (metaCell(doc, 'depends')?.findAll('a') ?? []).map(
    a => (a.attrs.href ?? '').split(/[?#]/)[0]!,
  )
}

/** The guess of the page in days, or the problems of its attributes. */
function daysOf(doc: Node): { days?: Days; errors: string[] } {
  const section = doc.byId('estimate')
  if (!section) return { errors: [] }
  const values = BLOCKS.map(([key]) => [key, section.attrs[`data-${key}`]] as const)
  if (values.every(([, v]) => v === undefined)) return { errors: [] }
  const errors = values
    .filter(([, v]) => !WHOLE.test(v ?? ''))
    .map(([key]) => `section#estimate: data-${key} must be a whole number of days`)
  if (errors.length) return { errors }
  const days = Object.fromEntries(values.map(([k, v]) => [k, Number(v)])) as Days
  if (days.build + days.qa + days.rollout === 0)
    return { errors: ['section#estimate needs a guess over 0 days'] }
  return { days, errors: [] }
}

/** The first date of a page: the date of its folder (`<date>-<slug>`), else its date cell. */
function startOf(file: string, doc: Node): string {
  const folder = /^\d{4}-\d{2}-\d{2}/.exec(basename(dirname(file)))?.[0]
  return folder ?? flat(metaCell(doc, 'date')?.text() ?? '')
}

/**
 * The rows of the chart of a page: each page that it depends on, then the page, in the order of
 * their start. Problems are in `errors`; with a problem, `rows` is empty.
 */
export function schedule(file: string, text?: string): { rows: Row[]; errors: string[] } {
  const rows = new Map<string, Row>()
  const errors: string[] = []
  const visit = (path: string, stack: string[], source?: string): Row | undefined => {
    const done = rows.get(path)
    if (done) return done
    if (stack.includes(path)) {
      errors.push(
        `the dependencies make a cycle: ${[...stack, path].map(p => basename(dirname(p))).join(' → ')}`,
      )
      return undefined
    }
    const doc = parse(source ?? readFileSync(path, 'utf8'))
    const name = basename(dirname(path))
    const { days, errors: own } = daysOf(doc)
    errors.push(...own.map(e => (stack.length ? `${name}: ${e}` : e)))
    let start = startOf(path, doc)
    for (const href of dependsHrefs(doc)) {
      const target = resolve(dirname(path), href)
      if (!href.endsWith('index.html') || !existsSync(target)) {
        errors.push(`${name}: the Depends on cell links no page at ${href}`)
        continue
      }
      const row = visit(target, [...stack, path])
      if (row && row.end > start) start = row.end
    }
    if (!days) {
      if (stack.length)
        errors.push(`${name} has no estimate: write the guess on its section#estimate`)
      return undefined
    }
    const title = flat(doc.findAll('h1')[0]?.text() ?? name)
    const row = {
      file: path,
      title,
      days,
      start,
      end: addDays(start, days.build + days.qa + days.rollout),
    }
    rows.set(path, row)
    return row
  }
  visit(file, [], text)
  if (errors.length) return { rows: [], errors }
  return { rows: [...rows.values()].sort((a, b) => a.start.localeCompare(b.start)), errors }
}

/** The HTML of the chart of the page at `file`, between its markers. Empty with no guess. */
export function ganttHtml(file: string, rows: Row[]): string {
  const self = rows.find(r => r.file === file)
  if (!self) return ''
  const first = rows[0]!.start
  const span = Math.max(1, between(first, self.end), ...rows.map(r => between(first, r.end)))
  const pct = (n: number) => `${((100 * n) / span).toFixed(2)}%`
  const total = between(first, self.end)
  const blocks = (r: Row) =>
    BLOCKS.map(
      ([key, label]) =>
        `<span class="seg ${key}" data-days="${r.days[key]}" style="flex:${r.days[key]}" title="${label}: ${r.days[key]} days"></span>`,
    ).join('')
  const row = (r: Row) => {
    const href = relative(dirname(file), r.file).split(sep).join('/')
    const name =
      r.file === file
        ? `<b>${escapeHtml(r.title)}</b>`
        : `<a href="${escapeHtml(href)}">${escapeHtml(r.title)}</a>`
    const bar = `<span class="gantt-bar" style="margin-left:${pct(between(first, r.start))};width:${pct(between(r.start, r.end))}">${blocks(r)}</span>`
    return `<li class="gantt-row" data-start="${r.start}" data-end="${r.end}">${name}<span class="gantt-track">${bar}</span><small>${r.start} to ${r.end}</small></li>`
  }
  const legend = BLOCKS.map(
    ([key, label]) => `<li class="${key}">${label}: ${self.days[key]} days</li>`,
  ).join('')
  return (
    `<p class="gantt-total">Delivery in ${total} days, on ${self.end}.</p>` +
    `<ul class="gantt-legend">${legend}</ul>` +
    `<ol class="gantt-rows">${rows.map(row).join('')}</ol>`
  )
}

/** The page text with a new chart. A page with no markers stays the same. */
export function fillGantt(text: string, file: string): string {
  if (!CHART.test(text)) return text
  const { rows } = schedule(file, text)
  const html = ganttHtml(file, rows)
  return text.replace(CHART, () => `${OPEN}${html}${CLOSE}`)
}

/**
 * The estimate problems of a page. With `required`, the page must have section#estimate, the
 * chart markers and the Depends on cell.
 */
export function estimateErrors(file: string, text: string, required: boolean): string[] {
  const doc = parse(text)
  const section = doc.byId('estimate')
  if (!section) return required ? ['section#estimate is missing'] : []
  const out: string[] = []
  if (required && !metaCell(doc, 'depends'))
    out.push('dd[data-meta="depends"] is missing; write "None" when the page depends on no page')
  if (!CHART.test(text)) out.push('section#estimate has no chart markers <!-- skillsaw:gantt -->')
  const { rows, errors } = schedule(file, text)
  out.push(...errors)
  if (!errors.length && CHART.test(text)) {
    if (!rows.some(r => r.file === file))
      out.push('section#estimate needs data-build, data-qa and data-rollout: the guess in days')
    const built = CHART.exec(text)![0]
    if (built !== `${OPEN}${ganttHtml(file, rows)}${CLOSE}`)
      out.push('the Gantt chart is out of date: run build on the page')
  }
  return out
}

/** The text of the header cell for the pages that it depends on, added when it is missing. */
export function withDependsCell(text: string): string {
  if (/<dd data-meta="depends">/.test(text)) return text
  const end = text.indexOf('</dl>', text.indexOf('<dl class="meta">'))
  if (end === -1) throw new UsageError('the page has no dl.meta header for the Depends on cell')
  return `${text.slice(0, end)}  <div><dt>Depends on</dt><dd data-meta="depends">None</dd></div>\n  ${text.slice(end)}`
}

/** Refuses a new dependency that makes a cycle. */
export function checkNoCycle(file: string, text: string): void {
  const cycle = schedule(file, text).errors.find(e => e.includes('cycle'))
  if (cycle) throw new UsageError(cycle)
}
