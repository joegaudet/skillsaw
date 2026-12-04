// The GitHub review of one polish round: a body with the round table, one inline comment for each
// finding on a line of the diff (the call), and one reply to it (the response). No I/O here.
import { LEVELS, PASSES, SEVERITIES, STATES, type RoundFinding, type RoundRecord } from './record'

export interface ReviewComment {
  path: string
  line: number
  side: 'RIGHT'
  body: string
}

export interface Plan {
  review: { commit_id: string; event: 'COMMENT'; body: string; comments: ReviewComment[] }
  /** One reply for each inline comment. `comment` is its index in `review.comments`. */
  replies: { comment: number; path: string; line: number; body: string }[]
}

export interface PlanContext {
  /** `owner/name` on github.com. Absent: no links. */
  repo?: string
  /** The lines of the new side of each hunk of the pull request (`diffLines`). */
  lines: Map<string, Set<number>>
  /** The indexes of findings that GitHub refused inline: they go in the body only. */
  bodyOnly?: Set<number>
  /** True: the review posts as the user, so each text starts with the skillsaw line. */
  byUser?: boolean
}

/** The emoji of each pass, severity and state. The review uses no other emoji. */
export const EMOJI = {
  pass: { Simplify: '🧹', 'Code quality': '📏', 'Code review': '🔍', 'Security review': '🛡️' },
  severity: { Critical: '🔴', Important: '🟠', Nit: '🟡' },
  state: { fixed: '✅', accepted: '🤝', 'not-fixed': '⏸️' },
  fixable: '🛠️',
  saw: '🪚',
} as const

const STATE_NAMES = { fixed: 'Fixed', accepted: 'Accepted', 'not-fixed': 'Not fixed' } as const
const BY_USER = `${EMOJI.saw} skillsaw review\n\n`
/** The level that fixes each severity: `low` fixes Critical, `medium` also Important, `high` also Nit. */
const FIXED_AT = { Critical: 'low', Important: 'medium', Nit: 'high' } as const

/** The level that fixes a not-fixed finding when it is above the level of the round, else undefined. */
function higherLevel(f: RoundFinding, level: string): string | undefined {
  const at = FIXED_AT[f.severity]
  return f.state === 'not-fixed' && LEVELS.indexOf(at) > LEVELS.indexOf(level as never)
    ? at
    : undefined
}

/** The remediation, or '' for "None." of an old record. */
const remedy = (f: RoundFinding) => (f.remediation.trim() === 'None.' ? '' : f.remediation)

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

/** The state with its emoji, and where it was fixed: the label of a reply, or the start of a cell. */
function stateLabel(
  f: RoundFinding,
  commit: string | null,
  sha: (s: string) => string,
  bold = false,
): string {
  const name = `${EMOJI.state[f.state]} ${STATE_NAMES[f.state]}`
  const label = bold ? `**${name}**` : name
  if (f.state !== 'fixed') return label
  const fix = f.sha ?? commit
  return fix ? `${label} in ${sha(fix)}` : `${label} in the working tree`
}

/** The state cell of the table. */
function state(f: RoundFinding, commit: string | null, sha: (s: string) => string): string {
  const label = stateLabel(f, commit, sha)
  return f.state === 'fixed' ? label : `${label}: ${f.reason}`
}

/** The reply to the comment of a finding: the state as a bold label, then the text. */
function reply(f: RoundFinding, r: RoundRecord, sha: (s: string) => string): string {
  const label = stateLabel(f, r.commit, sha, true)
  const level = higherLevel(f, r.level)
  const head = level ? `${label} · ${EMOJI.fixable} level ${level} fixes it` : label
  const text =
    f.state === 'fixed' ? [remedy(f)] : [f.reason!, f.state === 'accepted' ? remedy(f) : '']
  return [head, ...text.filter(Boolean)].join('\n\n')
}

function scoreLine(score: RoundRecord['score']): string | undefined {
  if (!score || score.before === null || score.after === null) return undefined
  const way = score.after > score.before ? 'up' : score.after < score.before ? 'down' : 'same'
  return `Quality score: ${score.before} before, ${score.after} after (${way}).`
}

/** The table of the given findings: the findings that have no inline comment. */
function table(r: RoundRecord, l: ReturnType<typeof links>, findings: RoundFinding[]): string[] {
  const rank = (f: RoundFinding) =>
    SEVERITIES.indexOf(f.severity) * 2 + (f.state === 'fixed' ? 0 : 1)
  const sorted = findings
    .map((f, i) => ({ f, i }))
    .sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i)
  const rows = sorted
    .slice(0, MAX_ROWS)
    .map(
      ({ f }, n) =>
        `| ${n + 1} | ${EMOJI.pass[f.pass]} ${f.pass} | ${EMOJI.severity[f.severity]} ${f.severity} | ${l.location(f)} | ${cell(`${f.id ? `${f.id}: ` : ''}${f.finding}`)} | ${cell(remedy(f))} | ${cell(state(f, r.commit, l.sha))} |`,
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

/** The count of each pass and of each state. With `passes`: one list item for each pass, with what it checked. */
function passLines(r: RoundRecord): string {
  const lines = PASSES.map(p => {
    const found = r.findings.filter(f => f.pass === p)
    const states = STATES.map(s => [s, found.filter(f => f.state === s).length] as const)
      .filter(([, n]) => n)
      .map(([s, n]) => `${n} ${EMOJI.state[s]}`)
    const count = found.length
      ? `${plural(found.length, 'finding')} (${states.join(', ')})`
      : 'no finding'
    return {
      line: `${EMOJI.pass[p]} ${p}: ${count}`,
      checked: r.passes?.find(c => c.pass === p)?.checked,
    }
  })
  if (!r.passes) return lines.map(l => l.line).join(' · ')
  return lines.map(l => `- ${l.line}.${l.checked ? ` Checked: ${cell(l.checked)}` : ''}`).join('\n')
}

/** The not-fixed findings that a higher level fixes, and the command that fixes them, or nothing. */
function fixableSection(r: RoundRecord, l: ReturnType<typeof links>): string[] {
  const found = r.findings.filter(f => higherLevel(f, r.level))
  if (!found.length) return []
  const level = LEVELS[Math.max(...found.map(f => LEVELS.indexOf(FIXED_AT[f.severity])))]
  const rows = found
    .slice(0, MAX_ROWS)
    .map(f => `- ${EMOJI.severity[f.severity]} ${f.severity} ${l.location(f)} ${cell(f.finding)}`)
  if (found.length > MAX_ROWS) rows.push(`- ${found.length - MAX_ROWS} more.`)
  return [
    `**${EMOJI.fixable} Fixable at a higher level**\n\n${rows.join('\n')}\n\nTo fix them: \`/skillsaw:polish-once level=${level}\``,
  ]
}

function verifyLine(v: NonNullable<RoundRecord['verify']>): string {
  const what =
    v.result === 'confirmed'
      ? 'confirmed each fix, reason and remediation.'
      : 'found errors, and the round corrected them.'
  return [`Verify: ${v.by} ${what}`, ...(v.notes ?? [])].join(' ')
}

/**
 * The count of each pass, the count of inline and body-only findings, and a table of the
 * body-only findings. An inline finding is not in the table: its comment and reply hold it.
 */
function findingParts(r: RoundRecord, l: ReturnType<typeof links>, inline: Set<number>): string[] {
  const only = r.findings.filter((_, i) => !inline.has(i))
  const n = inline.size
  const count = `${plural(n, 'finding')} ${n === 1 ? 'is an inline comment on its line' : 'are inline comments on their lines'}.`
  if (!only.length) return [passLines(r), count]
  return [
    passLines(r),
    table(r, l, only).join('\n'),
    `${count} ${only.length} ${only.length === 1 ? 'is' : 'are'} only in this table.`,
  ]
}

function body(r: RoundRecord, l: ReturnType<typeof links>, inline: Set<number>): string {
  const heading = `### ${EMOJI.saw} Polish round ${r.round}${r.rounds ? ` of ${r.rounds}` : ''} · level ${r.level}`
  const parts = [heading, commitLine(r, l), ...fixableSection(r, l)]
  if (r.findings.length) parts.push(...findingParts(r, l, inline))
  else if (r.passes) parts.push(passLines(r))
  if (r.report)
    parts.push(`The quality report: ${/^https:\/\//.test(r.report) ? r.report : `\`${r.report}\``}`)
  if (r.guides?.length) parts.push(`Review guides: ${r.guides.map(g => `\`${g}\``).join(', ')}.`)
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
  const sign = (text: string) => (ctx.byUser ? `${BY_USER}${text}` : text)
  const inline = inlineFindings(r, ctx).map(i => ({ f: r.findings[i]!, i }))
  const comments: ReviewComment[] = inline.map(({ f }) => ({
    path: f.file,
    line: f.line!,
    side: 'RIGHT',
    body: sign(
      `${EMOJI.pass[f.pass]} **${f.pass}** · ${EMOJI.severity[f.severity]} ${f.severity} · level ${r.level}${f.id ? ` · ${f.id}` : ''}\n\n${f.finding}`,
    ),
  }))
  return {
    review: {
      commit_id: r.head,
      event: 'COMMENT',
      body: sign(body(r, l, new Set(inline.map(({ i }) => i)))),
      comments,
    },
    replies: inline.map(({ f }, n) => ({
      comment: n,
      path: f.file,
      line: f.line!,
      body: sign(reply(f, r, l.sha)),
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
