// The pure logic of Coder insights: the record of a group, its evidence and its recurrence before
// and after its merge. Like ladders.ts, it reads no file and runs no program.
import { UsageError } from '../core/command'
import { parse } from '../core/html'
import {
  INSIGHT_KINDS,
  INSIGHT_STATES,
  INSIGHTS_PANE,
  type Evidence,
  type FeedRow,
  type Insight,
  type InsightKind,
  type InsightState,
  type Ladder,
  type RungFinding,
  type TreeFile,
} from './core'
import { cut } from './ladders'

/** What `insights add --record` reads. The skill writes it. */
export interface InsightRecord {
  id: string
  title?: string
  kind?: InsightKind
  /** A run records a group as listed or open. sync and dismiss give the other states. */
  state?: 'listed' | 'open'
  pr?: number
  prUrl?: string
  evidence: Evidence[]
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,62}$/
const HTTPS = /^https:\/\/[^\s"<>]+$/
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isCount = (v: unknown, min: number) => Number.isInteger(v) && (v as number) >= min

/**
 * Reads a record from JSON. It copies only the known fields, so an author in the file never goes
 * into tree.json (NFR-3).
 * @throws UsageError for a bad field, with its name.
 */
export function insightRecord(v: unknown): InsightRecord {
  const bad = (why: string) => new UsageError(`the insight record: ${why}`)
  if (!isObject(v)) throw bad('must be a JSON object')
  // The id is also the branch name insights/<id>.
  if (typeof v.id !== 'string' || !SLUG.test(v.id))
    throw bad('id must be a slug of a-z, 0-9 and -, such as console-log-in-src')
  if (v.title !== undefined && (typeof v.title !== 'string' || !v.title.trim()))
    throw bad('title must be text')
  if (v.kind !== undefined && !INSIGHT_KINDS.includes(v.kind as InsightKind))
    throw bad(`kind must be ${INSIGHT_KINDS.join(', ')}`)
  if (v.state !== undefined && v.state !== 'listed' && v.state !== 'open')
    throw bad('state must be listed or open')
  if (v.pr !== undefined && !isCount(v.pr, 1)) throw bad('pr must be a pull request number')
  if (v.prUrl !== undefined && (typeof v.prUrl !== 'string' || !HTTPS.test(v.prUrl)))
    throw bad('prUrl must be an https URL')
  const good = (e: unknown): e is Evidence =>
    isObject(e) &&
    typeof e.ladder === 'string' &&
    isCount(e.round, 1) &&
    isCount(e.index, 0) &&
    (e.after === undefined || typeof e.after === 'boolean')
  if (!Array.isArray(v.evidence) || !v.evidence.every(good))
    throw bad('evidence must be a list of { ladder, round, index, after }')
  return {
    id: v.id,
    ...(v.title === undefined ? {} : { title: v.title as string }),
    ...(v.kind === undefined ? {} : { kind: v.kind as InsightKind }),
    ...(v.state === undefined ? {} : { state: v.state }),
    ...(v.pr === undefined ? {} : { pr: v.pr as number }),
    ...(v.prUrl === undefined ? {} : { prUrl: v.prUrl as string }),
    evidence: v.evidence.map(e => ({
      ladder: e.ladder,
      round: e.round,
      index: e.index,
      ...(e.after ? { after: true } : {}),
    })),
  }
}

const evidenceKey = (e: Evidence) => `${e.ladder} round ${e.round} finding ${e.index}`

/**
 * True when the evidence is a finding of a rung of the tree. A rung from before 2026-12 has no
 * findings list: `readPage` reads its report page, as `insights collect` does.
 */
export function isFinding(
  tree: TreeFile,
  e: Evidence,
  readPage: (url: string) => RungFinding[] | undefined = () => undefined,
): boolean {
  const rung = tree.artifacts?.[e.ladder]?.rungs.find(r => r.round === e.round)
  const list = rung && (rung.findings ?? readPage(rung.url))
  return list ? e.index < list.length : false
}

/** The group in a fixed field order, with no empty field. */
function ordered(g: Insight): Insight {
  return {
    title: g.title,
    ...(g.kind ? { kind: g.kind } : {}),
    state: g.state,
    ...(g.pr === undefined ? {} : { pr: g.pr }),
    ...(g.prUrl ? { prUrl: g.prUrl } : {}),
    dates: Object.fromEntries(INSIGHT_STATES.filter(s => g.dates[s]).map(s => [s, g.dates[s]])),
    ...(g.reason ? { reason: g.reason } : {}),
    evidence: g.evidence,
    ...(g.recurrence ? { recurrence: g.recurrence } : {}),
  }
}

/** Sets the state of a group and stamps its date. */
export const withState = (g: Insight, state: Insight['state'], day: string): Insight =>
  ordered({ ...g, state, dates: g.state === state ? g.dates : { ...g.dates, [state]: day } })

/**
 * The group of `record` in `tree`: a new group, or the group that exists with the new evidence,
 * state and pull request. The title and the kind of a group that exists stay. A record state
 * before the state of the group does not move the group back.
 * @throws UsageError for a dismissed group, or for evidence that is not a finding of a rung.
 */
export function putInsight(
  tree: TreeFile,
  record: InsightRecord,
  day: string,
  resolve: (e: Evidence) => boolean = e => isFinding(tree, e),
): Insight {
  const old = tree.insights?.[record.id]
  if (old?.state === 'dismissed')
    throw new UsageError(
      `${record.id} is dismissed (${old.reason ?? 'no reason'}), so a run does not record it again`,
    )
  const missing = record.evidence.find(e => !resolve(e))
  if (missing) throw new UsageError(`${evidenceKey(missing)} is not a finding of a rung`)
  if (!old && !(record.title && record.kind && record.state))
    throw new UsageError(`${record.id} is a new group: the record needs a title, kind and state`)
  const base: Insight = old ?? {
    title: record.title!,
    kind: record.kind!,
    state: record.state!,
    dates: { [record.state!]: day },
    evidence: [],
  }
  const seen = new Set(base.evidence.map(evidenceKey))
  const evidence = [...base.evidence, ...record.evidence.filter(e => !seen.has(evidenceKey(e)))]
  const g: Insight = {
    ...base,
    ...(record.pr === undefined ? {} : { pr: record.pr }),
    ...(record.prUrl ? { prUrl: record.prUrl } : {}),
    evidence,
  }
  // A group never moves back: listed, open, merged, measured is the order of INSIGHT_STATES.
  const rank = (s: Insight['state']) => INSIGHT_STATES.indexOf(s)
  const forward = record.state && rank(record.state) > rank(g.state)
  return withState(g, forward ? record.state! : g.state, day)
}

/** The keys of the polished PRs: ladders with a PR and a rung, not of an insights branch, by first round. */
function polished(ladders: Record<string, Ladder>): { key: string; date: string }[] {
  return Object.entries(ladders)
    .filter(
      ([, l]) => l.pr !== undefined && l.rungs.length > 0 && !l.branch.startsWith('insights/'),
    )
    .map(([key, l]) => ({ key, date: l.rungs.map(r => r.date).sort()[0]! }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key))
}

/**
 * The count of the group in the 10 polished PRs up to `at`, and in the first 10 after it. A PR
 * first polished on the day `at` counts as before.
 */
export function recurrence(
  g: Insight,
  ladders: Record<string, Ladder>,
  at: string,
  withAfter = true,
): NonNullable<Insight['recurrence']> {
  const inGroup = new Set(g.evidence.map(e => e.ladder))
  const all = polished(ladders)
  const count = (prs: { key: string }[]): [number, number] => [
    prs.filter(p => inGroup.has(p.key)).length,
    prs.length,
  ]
  const before = count(all.filter(p => p.date <= at).slice(-10))
  if (!withAfter) return { before }
  return { before, after: count(all.filter(p => p.date > at).slice(0, 10)) }
}

/**
 * The group with its recurrence: before `today` for a group that is not merged, else before and
 * after its merge. A merged group with 10 polished PRs after its merge is measured.
 */
export function measure(g: Insight, ladders: Record<string, Ladder>, today: string): Insight {
  const merged = g.state === 'merged' || g.state === 'measured'
  const r = recurrence(g, ladders, (merged && g.dates.merged) || today, merged)
  const next = ordered({ ...g, recurrence: r })
  return g.state === 'merged' && r.after![1] >= 10 ? withState(next, 'measured', today) : next
}

/** "2 of 10", "3 of 10 → 1 of 6 so far" or "3 → 1 of 10 (−67%)". */
export function recurrenceText(g: Insight): string {
  const r = g.recurrence
  if (!r) return 'none'
  const [b, bt] = r.before
  if (!r.after) return `${b} of ${bt}`
  const [a, at] = r.after
  if (g.state !== 'measured') return `${b} of ${bt} → ${a} of ${at} so far`
  const head = bt === at ? `${b} → ${a} of ${at}` : `${b} of ${bt} → ${a} of ${at}`
  return `${head}${changeText(r)}`
}

/** " (−67%)": the change of the rate after the merge, or '' when it has no value. */
function changeText(r: NonNullable<Insight['recurrence']>): string {
  const [b, bt] = r.before
  const [a, at] = r.after ?? [0, 0]
  if (!b || !bt || !at) return ''
  const pct = Math.round(((a / at - b / bt) / (b / bt)) * 100)
  return ` (${pct < 0 ? '−' : '+'}${Math.abs(pct)}%)`
}

// ---- the knowledge base and links.json (FR-10, FR-11) ----

/** The short name of each kind, as the pane and the side tree show it. */
export const KIND_LABEL: Record<InsightKind, string> = {
  check: 'Check',
  'review-guide': 'Guide',
  rule: 'Rule',
  skill: 'Skill',
}
const KIND_WORDS: Record<InsightKind, string> = {
  check: 'a check',
  'review-guide': 'a review guide',
  rule: 'a rule',
  skill: 'a skill',
}
/** The order of the blocks in the pane: the open work first, the dismissed groups last. */
const PANE_ORDER: InsightState[] = ['open', 'merged', 'measured', 'listed', 'dismissed']

/** The groups of the tree in the order of the pane, then by id. */
export function paneGroups(tree: TreeFile): [string, Insight][] {
  return Object.entries(tree.insights ?? {}).sort(
    ([a, g], [b, h]) =>
      PANE_ORDER.indexOf(g.state) - PANE_ORDER.indexOf(h.state) || a.localeCompare(b),
  )
}

/** The side tree entries of the groups: each group that is not dismissed, in pane order. */
export const insightItems = (tree: TreeFile) =>
  paneGroups(tree)
    .filter(([, g]) => g.state !== 'dismissed')
    .map(([id, g]) => ({
      key: `insights/${id}`,
      label: g.kind ? KIND_LABEL[g.kind] : 'Group',
      title: g.title,
    }))

export const isHttps = (url: string | undefined): url is string => !!url && HTTPS.test(url)

/** The state tag of a block: "Draft PR · #241", "Measured · 3 → 1 of 10 (−67%)", "Listed". */
export function insightTag(g: Insight): string {
  const pr = g.pr === undefined ? '' : ` · #${g.pr}`
  switch (g.state) {
    case 'open':
      return `Draft PR${pr}`
    case 'merged':
      return `Merged${pr}`
    case 'measured':
      return `Measured · ${recurrenceText(g)}`
    case 'listed':
      return 'Listed'
    case 'dismissed':
      return 'Dismissed'
  }
}

/** "Recurrence: 3 of the 10 polished PRs before, 1 of the 10 after (−67%)", or '' with none. */
export function recurrenceLine(g: Insight): string {
  const r = g.recurrence
  if (!r) return ''
  const [b, bt] = r.before
  if (!r.after) return `Recurrence: ${b} of the last ${bt} polished PRs`
  const [a, at] = r.after
  const tail = g.state === 'measured' ? changeText(r) : ' so far'
  return `Recurrence: ${b} of the ${bt} polished PRs before, ${a} of the ${at} after${tail}`
}

/** The rungs of the evidence of a group, one time each, by PR number and round. */
export function evidenceRungs(
  tree: TreeFile,
  g: Insight,
): { label: string; url: string; pr?: number }[] {
  const seen = new Set<string>()
  return g.evidence
    .flatMap(e => {
      const l = tree.artifacts?.[e.ladder]
      const r = l?.rungs.find(x => x.round === e.round)
      const key = `${e.ladder} ${e.round}`
      if (!l || !r || seen.has(key)) return []
      seen.add(key)
      const name = l.pr === undefined ? l.title : `#${l.pr}`
      return [{ label: `${name} R${e.round}`, url: r.url, pr: l.pr, round: e.round }]
    })
    .sort(
      (x, y) =>
        (x.pr ?? Infinity) - (y.pr ?? Infinity) ||
        x.label.localeCompare(y.label) ||
        x.round - y.round,
    )
    .map(({ label, url, pr }) => ({ label, url, ...(pr === undefined ? {} : { pr }) }))
}

/** The facts line of a block: the PRs and findings, the merge or the reason of a dismissal. */
export function insightFacts(tree: TreeFile, g: Insight): string {
  const prs = new Set(g.evidence.map(e => e.ladder).filter(k => tree.artifacts?.[k])).size
  const n = g.evidence.length
  const parts = [`${prs} ${prs === 1 ? 'PR' : 'PRs'} · ${n} ${n === 1 ? 'finding' : 'findings'}.`]
  if ((g.state === 'merged' || g.state === 'measured') && g.dates.merged)
    parts.push(`Merged${g.pr === undefined ? '' : ` in #${g.pr}`} on ${g.dates.merged}.`)
  if (g.state === 'dismissed')
    parts.push(`Dismissed on ${g.dates.dismissed ?? 'an unknown day'}: ${g.reason ?? 'no reason'}`)
  return parts.join(' ')
}

/** The What's new text of one state of a group. */
function stateChange(g: Insight, state: InsightState): string {
  const kind = g.kind ? `, ${KIND_WORDS[g.kind]}` : ''
  switch (state) {
    case 'listed':
      return `Coder insights: listed${kind}.`
    case 'open':
      return `Coder insights: draft PR${g.pr === undefined ? '' : ` #${g.pr}`} opened${kind}.`
    case 'merged':
      return `Coder insights: merged${g.pr === undefined ? '' : ` in #${g.pr}`}.`
    case 'measured':
      return `Coder insights: measured. Recurrence ${recurrenceText(g)}.`
    case 'dismissed':
      return `Coder insights: dismissed.${g.reason ? ` ${g.reason}` : ''}`
  }
}

/**
 * One What's new row for each date of each group, newest first. The row links the pane. It has
 * no author: a group has none (NFR-3).
 */
export function insightFeed(tree: TreeFile): FeedRow[] {
  return Object.entries(tree.insights ?? {})
    .flatMap(([id, g]) =>
      INSIGHT_STATES.filter(s => g.dates[s]).map(s => ({
        key: `insights/${id}`,
        date: g.dates[s]!,
        author: '',
        change: stateChange(g, s),
        title: g.title,
        href: `#${INSIGHTS_PANE.id}`,
      })),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key))
}

/** One group in links.json (FR-11). Each link is https. */
export interface InsightLink {
  title: string
  kind: string
  state: InsightState
  /** The URL of the insight pull request, only when it is https. */
  pr?: string
  /** The numbers of the evidence pull requests, sorted. */
  evidence: number[]
  recurrence?: { before: [number, number]; after: [number, number] | [] }
}

/** The insights key of links.json, by group id. */
export function insightLinks(tree: TreeFile): Record<string, InsightLink> {
  return Object.fromEntries(
    Object.entries(tree.insights ?? {}).map(([id, g]) => {
      const prs = g.evidence.flatMap(e => {
        const pr = tree.artifacts?.[e.ladder]?.pr
        return pr === undefined ? [] : [pr]
      })
      const link: InsightLink = {
        title: g.title,
        kind: g.kind ?? '',
        state: g.state,
        ...(isHttps(g.prUrl) ? { pr: g.prUrl } : {}),
        evidence: [...new Set(prs)].sort((a, b) => a - b),
        ...(g.recurrence
          ? { recurrence: { before: g.recurrence.before, after: g.recurrence.after ?? [] } }
          : {}),
      }
      return [id, link]
    }),
  )
}

/** One finding of `insights collect`: where it is, and its short copy. It has no author (NFR-3). */
export interface CollectedFinding extends RungFinding {
  ladder: string
  pr?: number
  branch: string
  round: number
  date: string
  /** The head after the round, and the head of the round before it, else null. */
  head: string
  before: string | null
  /** The position in the findings of the rung: the evidence key of `insights add`. */
  index: number
}

/** The output of `insights collect`. */
export interface Collected {
  since: string
  ladders: number
  rungs: number
  findings: CollectedFinding[]
  insights: Record<string, InsightState>
  unread: { ladder: string; round: number; reason: string }[]
}

export const UNREAD_ARTIFACT = 'The report is an artifact, and the rung has no findings'

/** The day `days` days before `day`, both as YYYY-MM-DD. */
export function daysBefore(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - days)
  return d.toISOString().slice(0, 10)
}

/**
 * The findings of the rungs of the last `days` days, of all ladders but the insights branches. A
 * rung from before 2026-12 has no findings list: `readPage` reads its report page, else the rung
 * is unread.
 */
export function collectFindings(
  tree: TreeFile,
  opts: { days: number; today: string; readPage: (url: string) => RungFinding[] | undefined },
): Collected {
  const since = daysBefore(opts.today, opts.days)
  const out: Collected = { since, ladders: 0, rungs: 0, findings: [], insights: {}, unread: [] }
  for (const [key, l] of Object.entries(tree.artifacts ?? {}).sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    if (l.branch.startsWith('insights/')) continue
    const rungs = [...l.rungs].sort((a, b) => a.round - b.round)
    let seen = false
    rungs.forEach((r, n) => {
      if (r.date < since) return
      seen = true
      out.rungs++
      const list = r.findings ?? opts.readPage(r.url)
      if (!list) {
        out.unread.push({ ladder: key, round: r.round, reason: UNREAD_ARTIFACT })
        return
      }
      const before = n > 0 ? rungs[n - 1]!.head : null
      list.forEach((f, index) =>
        out.findings.push({
          ladder: key,
          ...(l.pr === undefined ? {} : { pr: l.pr }),
          branch: l.branch,
          round: r.round,
          date: r.date,
          head: r.head,
          before,
          index,
          pass: f.pass,
          severity: f.severity,
          ...(f.id === undefined ? {} : { id: f.id }),
          file: f.file,
          ...(f.line === undefined ? {} : { line: f.line }),
          state: f.state,
          finding: f.finding,
        }),
      )
    })
    if (seen) out.ladders++
  }
  out.insights = Object.fromEntries(
    Object.entries(tree.insights ?? {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, g]) => [id, g.state]),
  )
  return out
}

const STATES: [string, string][] = [
  ['Fixed', 'fixed'],
  ['Accepted', 'accepted'],
  ['Not fixed', 'not-fixed'],
]

/**
 * The findings of the round section of a report page (`roundSection`), or undefined when the page
 * has no round section. The rows are in the order of `sortFindings`, not in record order, so the
 * index of a finding of an older rung is its row on the page.
 */
export function pageFindings(html: string): RungFinding[] | undefined {
  const section = parse(html).byId('round')
  if (section?.tag !== 'section') return undefined
  const text = (s: string) => s.replace(/\s+/g, ' ').trim()
  return (
    section
      .findAll('tbody')[0]
      ?.findAll('tr')
      .flatMap(tr => {
        const cells = tr.findAll('td').map(td => text(td.text()))
        if (cells.length < 7) return []
        const [, pass, severity, where, body, , state] = cells as string[]
        const loc = /^(.*):(\d+)$/.exec(where!)
        // A metric ID such as CQ-CC: a plain finding with a colon stays whole.
        const id = /^([A-Z][A-Z0-9]*-[A-Z0-9-]+): (.*)$/.exec(body!)
        return [
          {
            pass: pass!,
            severity: severity!,
            ...(id ? { id: id[1]! } : {}),
            file: loc ? loc[1]! : where!,
            ...(loc ? { line: Number(loc[2]) } : {}),
            state: STATES.find(([t]) => state!.startsWith(t))?.[1] ?? state!,
            finding: cut(id ? id[2]! : body!),
          },
        ]
      }) ?? []
  )
}
