import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { flag, parseArgs, required, type Args } from '../core/args'
import { UsageError, type Command, type IO } from '../core/command'
import { loadConfig } from '../core/config'
import { today } from '../core/repo'
import { realExec, type Exec } from '../polish/exec'
import { resolveRepo } from '../polish/post'
import { INSIGHT_KINDS, type Insight, type InsightKind, type RungFinding } from '../tree/core'
import {
  collectFindings,
  insightRecord,
  isFinding,
  measure,
  pageFindings,
  putInsight,
  recurrenceText,
  withState,
} from '../tree/insights'
import { TREE_FILE, ladderContext, writeTreeSection } from '../tree/tree'

const USAGE = `skillsaw insights <action>

  collect [--days 60] [--json]
                       Give the findings of the polish rungs of the last N days, with no network
                       call. A rung with no findings list gets the rows of its report page in the
                       quality folder. A rung with only a report artifact is in "unread". The
                       ladders of insights branches are not in the output, and no author is.
                       It exits with 1 when there is no tree.json.

  add --record FILE    Record a finding group of Coder insights in "insights" of tree.json, then
                       build the tree. The coder-insights skill writes FILE: { id, title, kind,
                       state (listed or open), pr, prUrl, evidence: [{ ladder, round, index,
                       after }] }. A group that exists gets the new evidence, state and pull
                       request; its title and kind stay. Its state never moves back, so a listed
                       record keeps an open group open. The command refuses a dismissed group, and
                       an evidence key that is not a finding of a rung. Nothing is written then.

  sync [--repo OWNER/NAME]
                       Read the state of the pull request of each open group with gh. A merge
                       gives merged with its date. A close with no merge gives dismissed. Then
                       count the recurrence of each merged group. It is the count of the group in
                       the 10 polished PRs before the merge and in the 10 after. With 10 after,
                       the group is measured. With no gh, it prints a warning and changes nothing.

  dismiss ID --reason TEXT [--title TEXT] [--kind KIND]
                       Dismiss a group, with the reason. A later run does not suggest it again.
                       A group that is not in tree.json gets a new entry.`

/** The output of a git or gh run, or undefined when it fails. */
const ok = (r: ReturnType<Exec>) => (r && r.code === 0 ? r.stdout : undefined)

/**
 * Reads the findings of the report page of an older rung, by its page key `quality/<folder>`.
 * A claude.ai link, a missing page or a page with no round section gives undefined.
 */
function pageReader(root: string): (url: string) => RungFinding[] | undefined {
  const quality = join(root, loadConfig(root).docs.quality)
  return url => {
    if (!url.startsWith('quality/')) return undefined
    const path = join(quality, url.slice('quality/'.length), 'index.html')
    return existsSync(path) ? pageFindings(readFileSync(path, 'utf8')) : undefined
  }
}

function collect(_exec: Exec, args: Args, io: IO, now: () => number): number {
  const raw = flag(args, 'days') ?? '60'
  if (!/^[1-9]\d*$/.test(raw))
    throw new UsageError('--days must be a whole number of days, such as 60')
  const file = join(loadConfig(io.cwd).tree, TREE_FILE)
  if (!existsSync(join(io.cwd, file))) {
    io.err(`insights collect: there is no ${file}. Run a polish round with a ladder first.`)
    return 1
  }
  const { tree } = ladderContext(io.cwd)
  const c = collectFindings(tree, {
    days: Number(raw),
    today: today(new Date(now())),
    readPage: pageReader(io.cwd),
  })
  if (args.flags.json) {
    io.out(JSON.stringify(c, null, 1))
    return 0
  }
  io.out(
    `since ${c.since}: ${c.findings.length} findings in ${c.rungs} rungs of ${c.ladders} ladders, ${c.unread.length} unread`,
  )
  for (const f of c.findings) {
    const where = `${f.file}${f.line === undefined ? '' : `:${f.line}`}`
    const pr = f.pr === undefined ? '' : ` #${f.pr}`
    const id = f.id ? `${f.id}: ` : ''
    io.out(
      `${f.ladder}${pr} round ${f.round} finding ${f.index}: ${f.state} ${f.severity} ${where} ${id}${f.finding}`,
    )
  }
  for (const u of c.unread) io.out(`unread ${u.ladder} round ${u.round}: ${u.reason}`)
  return 0
}

const written = (io: IO, paths: ReturnType<typeof writeTreeSection>) => {
  io.out(`${paths.json}: written`)
  if (paths.kb) io.out(`${paths.kb}: built`)
}

function add(_exec: Exec, args: Args, io: IO, now: () => number): number {
  const file = required(args, 'record')
  const path = isAbsolute(file) ? file : join(io.cwd, file)
  let value: unknown
  try {
    value = JSON.parse(readFileSync(path, 'utf8'))
  } catch (e) {
    throw new UsageError(`${file}: ${(e as Error).message}`)
  }
  const record = insightRecord(value)
  const day = today(new Date(now()))
  const { tree } = ladderContext(io.cwd)
  const ladders = tree.artifacts ?? {}
  const read = pageReader(io.cwd)
  const g = measure(
    putInsight(tree, record, day, e => isFinding(tree, e, read)),
    ladders,
    day,
  )
  const paths = writeTreeSection(io.cwd, 'insights', s => ({ ...s, [record.id]: g }))
  const prs = new Set(g.evidence.map(e => ladders[e.ladder]?.pr).filter(n => n !== undefined))
  const branches = new Set(g.evidence.map(e => e.ladder))
  io.out(`insight ${record.id}: ${g.kind}, ${g.state}${g.pr ? `, #${g.pr}` : ''}`)
  io.out(
    `evidence: ${g.evidence.length} findings in ${prs.size} PRs from ${branches.size} branches`,
  )
  io.out(`recurrence before: ${g.recurrence!.before[0]} of ${g.recurrence!.before[1]}`)
  written(io, paths)
  return 0
}

/** The state of a pull request from `gh pr view --json state,mergedAt,closedAt`. */
function prState(out: string | undefined): { state: string; day?: string } | undefined {
  try {
    const v = JSON.parse(out ?? '') as Record<string, unknown>
    const day = (t: unknown) => (typeof t === 'string' ? t.slice(0, 10) : undefined)
    if (v.state === 'OPEN') return { state: 'open' }
    if (v.state === 'MERGED') return { state: 'merged', day: day(v.mergedAt ?? v.closedAt) }
    if (v.state === 'CLOSED') return { state: 'dismissed', day: day(v.closedAt) }
  } catch {
    // Not JSON: the caller reports it.
  }
  return undefined
}

function sync(exec: Exec, args: Args, io: IO, now: () => number): number {
  const { tree } = ladderContext(io.cwd)
  if (!exec('gh', ['--version'])) {
    io.err(
      'insights sync: gh is not available, so no state changes. Install gh, then run it again.',
    )
    return 0
  }
  const day = today(new Date(now()))
  const repo = flag(args, 'repo') ?? resolveRepo(exec, io.cwd)
  const groups: Record<string, Insight> = { ...(tree.insights ?? {}) }
  let failed = false
  for (const [id, g] of Object.entries(groups)) {
    if (g.state !== 'open' || g.pr === undefined) continue
    const fields = ['--json', 'state,mergedAt,closedAt']
    const r = exec('gh', ['pr', 'view', String(g.pr), ...fields, ...(repo ? ['--repo', repo] : [])])
    const s = prState(ok(r))
    if (!s) {
      io.err(
        `#${g.pr}: cannot read the pull request: ${r?.stderr.trim() || 'no state in the answer'}`,
      )
      failed = true
      continue
    }
    io.out(`${id}: #${g.pr} ${s.state}${s.day ? ` ${s.day}` : ''}`)
    if (s.state === 'merged') groups[id] = withState(g, 'merged', s.day ?? day)
    if (s.state === 'dismissed')
      groups[id] = withState({ ...g, reason: 'Pull request closed' }, 'dismissed', s.day ?? day)
  }
  for (const [id, g] of Object.entries(groups)) {
    if (g.state !== 'merged' && g.state !== 'measured') continue
    groups[id] = measure(g, tree.artifacts ?? {}, day)
    if (!groups[id]!.recurrence!.after![1]) continue // No polished PR after the merge yet.
    io.out(`${id}: ${groups[id]!.state}, ${recurrenceText(groups[id]!)}`)
  }
  if (Object.keys(groups).length)
    written(
      io,
      writeTreeSection(io.cwd, 'insights', () => groups),
    )
  return failed ? 1 : 0
}

function dismiss(_exec: Exec, args: Args, io: IO, now: () => number): number {
  const id = args.positionals[1]
  if (!id) throw new UsageError('insights dismiss needs the id of a group')
  const reason = required(args, 'reason').trim()
  if (!reason) throw new UsageError('--reason must be text')
  const kind = flag(args, 'kind')
  if (kind !== undefined && !INSIGHT_KINDS.includes(kind as InsightKind))
    throw new UsageError(`--kind must be ${INSIGHT_KINDS.join(', ')}`)
  const { tree } = ladderContext(io.cwd)
  const old: Insight = tree.insights?.[id] ?? {
    title: flag(args, 'title') ?? id,
    ...(kind ? { kind: kind as InsightKind } : {}),
    state: 'listed',
    dates: {},
    evidence: [],
  }
  const g = withState({ ...old, reason }, 'dismissed', today(new Date(now())))
  const paths = writeTreeSection(io.cwd, 'insights', s => ({ ...s, [id]: g }))
  io.out(`insight ${id}: dismissed`)
  written(io, paths)
  return 0
}

/** The `insights` command with a given runner of gh and a given clock. Tests give fakes. */
export function insightsCommand(
  exec: Exec,
  deps: { now: () => number } = { now: Date.now },
): Command {
  return {
    name: 'insights',
    usage: USAGE,
    summary:
      'Collect the findings of the polish rungs, record the finding groups of Coder insights in tree.json, read the state of their pull requests, and dismiss a group',
    run(argv, io) {
      const args = parseArgs(argv, { booleans: ['json'] })
      const action = { collect, add, sync, dismiss }[args.positionals[0] ?? '']
      if (action) return action(exec, args, io, deps.now)
      throw new UsageError(
        'use `insights collect`, `insights add`, `insights sync` or `insights dismiss`; run `skillsaw insights --help` for the arguments',
      )
    },
  }
}

export const command: Command = insightsCommand(realExec)
