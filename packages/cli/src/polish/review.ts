// The GitHub review of one polish round: a body with the round table, one inline comment for each
// finding on a line of the diff (the call), and one reply to it (the response). No I/O here.
import { PASSES, SEVERITIES, type RoundFinding, type RoundRecord } from './record'

export interface ReviewComment {
  path: string
  line: number
  side: 'RIGHT'
  body: string
}

export interface Plan {
  review: { commit_id: string; event: 'COMMENT'; body: string; comments: ReviewComment[] }
  /** One reply for each inline comment. `comment` is its index in `review.comments`. */
  replies: { comment: number; path: string; line: number; body: string; resolve: boolean }[]
}

export interface PlanContext {
  /** `owner/name` on github.com. Absent: no links. */
  repo?: string
  /** The lines of the new side of each hunk of the pull request (`diffLines`). */
  lines: Map<string, Set<number>>
  /** The indexes of findings that GitHub refused inline: they go in the body only. */
  bodyOnly?: Set<number>
}

const MAX_ROWS = 20
const AI_LINE = 'An AI agent wrote this review with the skillsaw `polish-once` skill.'

const cell = (s: string) => s.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|')
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function links(repo: string | undefined, head: string) {
  const base = repo && `https://github.com/${repo}`
  return {
    sha: (sha: string) => (base ? `[\`${sha}\`](${base}/commit/${sha})` : `\`${sha}\``),
    location(f: RoundFinding) {
      const label = `\`${f.file}${f.line ? `:${f.line}` : ''}\``
      if (!base) return label
      const path = f.file.split('/').map(encodeURIComponent).join('/')
      return `[${label}](${base}/blob/${head}/${path}${f.line ? `#L${f.line}` : ''})`
    },
  }
}

function state(f: RoundFinding, commit: string | null, sha: (s: string) => string): string {
  if (f.state === 'accepted') return `Accepted: ${f.reason}`
  if (f.state === 'not-fixed') return `Not fixed: ${f.reason}`
  const fix = f.sha ?? commit
  return fix ? `Fixed in ${sha(fix)}` : 'Fixed, not committed'
}

function scoreLine(score: RoundRecord['score']): string | undefined {
  if (!score || score.before === null || score.after === null) return undefined
  const way = score.after > score.before ? 'up' : score.after < score.before ? 'down' : 'same'
  return `Quality score: ${score.before} before, ${score.after} after (${way}).`
}

function table(r: RoundRecord, l: ReturnType<typeof links>): string[] {
  const rank = (f: RoundFinding) =>
    SEVERITIES.indexOf(f.severity) * 2 + (f.state === 'fixed' ? 0 : 1)
  const sorted = r.findings
    .map((f, i) => ({ f, i }))
    .sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i)
  const rows = sorted
    .slice(0, MAX_ROWS)
    .map(
      ({ f }, n) =>
        `| ${n + 1} | ${f.pass} | ${f.severity} | ${l.location(f)} | ${cell(`${f.id ? `${f.id}: ` : ''}${f.finding}`)} | ${cell(f.remediation)} | ${cell(state(f, r.commit, l.sha))} |`,
    )
  const rest = sorted.slice(MAX_ROWS).map(({ f }) => f)
  const out = [
    '| # | Pass | Severity | Location | Finding | Remediation | State |',
    '|---|------|----------|----------|---------|-------------|-------|',
    ...rows,
  ]
  if (rest.length) {
    const each = SEVERITIES.map(s => [s, rest.filter(f => f.severity === s).length] as const)
      .filter(([, n]) => n)
      .map(([s, n]) => `${n} ${s}`)
    const report = r.report ? ` Each one is in the quality report.` : ''
    out.push(
      '',
      `${plural(rest.length, 'more finding')} ${rest.length === 1 ? 'is' : 'are'} not in the table: ${each.join(' and ')}.${report}`,
    )
  }
  return out
}

function commitLine(r: RoundRecord, l: ReturnType<typeof links>): string {
  const empty = r.findings.length === 0
  const commit = r.commit
    ? `Commit: ${l.sha(r.commit)}.${empty ? ' The four passes found nothing.' : ''}`
    : empty
      ? 'The four passes found nothing, and the round changed no file.'
      : 'No commit: the round changed nothing.'
  return [commit, scoreLine(r.score)].filter(Boolean).join(' ')
}

/** The count of each pass. With `passes`: one list item for each pass, with what it checked. */
function passLines(r: RoundRecord): string {
  const lines = PASSES.map(p => {
    const n = r.findings.filter(f => f.pass === p).length
    const checked = r.passes?.find(c => c.pass === p)?.checked
    return `${p}: ${n ? plural(n, 'finding') : 'no finding'}.${checked ? ` Checked: ${cell(checked)}` : ''}`
  })
  return r.passes ? lines.map(l => `- ${l}`).join('\n') : lines.join(' ')
}

function verifyLine(v: NonNullable<RoundRecord['verify']>): string {
  const what =
    v.result === 'confirmed'
      ? 'confirmed each fix, reason and remediation.'
      : 'found errors, and the round corrected them.'
  return [`Verify: ${v.by} ${what}`, ...(v.notes ?? [])].join(' ')
}

/** The count of each pass, the table, and the count of inline and body-only findings. */
function findingParts(r: RoundRecord, l: ReturnType<typeof links>, inline: number): string[] {
  const only = r.findings.length - inline
  return [
    passLines(r),
    table(r, l).join('\n'),
    `${plural(inline, 'finding')} ${inline === 1 ? 'is an inline comment on its line' : 'are inline comments on their lines'}. ${only} ${only === 1 ? 'is' : 'are'} only in this table.`,
  ]
}

function body(r: RoundRecord, l: ReturnType<typeof links>, inline: number): string {
  const heading = `### Polish round ${r.round}${r.rounds ? ` of ${r.rounds}` : ''} (level: ${r.level})`
  const parts = [heading, commitLine(r, l)]
  if (r.findings.length) parts.push(...findingParts(r, l, inline))
  else if (r.passes) parts.push(passLines(r))
  if (r.report)
    parts.push(`The quality report: ${/^https:\/\//.test(r.report) ? r.report : `\`${r.report}\``}`)
  parts.push(...(r.notes ?? []))
  if (r.gates.length)
    parts.push(`Gates: ${r.gates.map(g => `\`${g.command}\` ${g.result}.`).join(' ')}`)
  if (r.verify) parts.push(verifyLine(r.verify))
  parts.push(AI_LINE)
  return parts.join('\n\n')
}

/** The review of a round: its body, its inline comments and the reply to each one. */
export function buildPlan(r: RoundRecord, ctx: PlanContext): Plan {
  const l = links(ctx.repo, r.head)
  const inline = inlineFindings(r, ctx).map(i => ({ f: r.findings[i]!, i }))
  const comments: ReviewComment[] = inline.map(({ f }) => ({
    path: f.file,
    line: f.line!,
    side: 'RIGHT',
    body: `**${f.pass}** · ${f.severity}${f.id ? ` · ${f.id}` : ''}\n\n${f.finding}`,
  }))
  return {
    review: { commit_id: r.head, event: 'COMMENT', body: body(r, l, inline.length), comments },
    replies: inline.map(({ f }, n) => ({
      comment: n,
      path: f.file,
      line: f.line!,
      resolve: f.state !== 'not-fixed',
      body: `${f.remediation}\n\n${state(f, r.commit, l.sha)}${f.state === 'fixed' ? '.' : ''}`,
    })),
  }
}

/** The indexes of the findings that `buildPlan` makes inline, in the order of the comments. */
export function inlineFindings(r: RoundRecord, ctx: PlanContext): number[] {
  return r.findings
    .map((f, i) => ({ f, i }))
    .filter(({ f, i }) => f.line && ctx.lines.get(f.file)?.has(f.line) && !ctx.bodyOnly?.has(i))
    .map(({ i }) => i)
}
