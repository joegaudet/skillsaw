// The round record of a polish round: the JSON file that the agent writes.
import { readFileSync } from 'node:fs'
import { isAbsolute, normalize } from 'node:path'
import { UsageError } from '../core/command'
import { text } from '../quality/report-types'

export const PASSES = ['Simplify', 'Code quality', 'Code review', 'Security review'] as const
export const SEVERITIES = ['Critical', 'Important', 'Nit'] as const
export const STATES = ['fixed', 'accepted', 'not-fixed'] as const
const LEVELS = ['low', 'medium', 'high']

export interface RoundFinding {
  pass: (typeof PASSES)[number]
  severity: (typeof SEVERITIES)[number]
  /** A metric ID, for example `CQ-CC`. */
  id?: string
  file: string
  /** A line of the pull request head after the push of the round. */
  line?: number
  finding: string
  remediation: string
  state: (typeof STATES)[number]
  reason?: string
  /** The SHA of the fix. Absent: the commit of the round. */
  sha?: string
}

export interface RoundRecord {
  round: number
  rounds?: number
  level: string
  commit: string | null
  head: string
  score?: { before: number | null; after: number | null }
  gates: { command: string; result: string }[]
  /** An https URL of the published quality report, or its path in the repo. */
  report?: string
  notes?: string[]
  findings: RoundFinding[]
}

type Raw = Record<string, unknown>
type Check = [(f: Raw) => boolean, string]

const SHA = /^[0-9a-f]{7,40}$/
const oneOf = (list: readonly string[]) => (v: unknown) => !list.includes(v as string)
const count = (v: unknown, min: number) => !(Number.isInteger(v) && (v as number) >= min)

const RECORD_CHECKS: Check[] = [
  [r => count(r.round, 1), '"round" must be a number, 1 or more'],
  [r => r.rounds !== undefined && count(r.rounds, 1), '"rounds" must be a number, 1 or more'],
  [r => oneOf(LEVELS)(r.level), `"level" must be one of ${LEVELS.join(', ')}`],
  [r => r.commit !== null && !SHA.test(String(r.commit)), '"commit" must be a commit SHA or null'],
  [
    r => !/^[0-9a-f]{40}$/.test(String(r.head)),
    '"head" must be the full SHA of the pull request head',
  ],
  [r => r.report !== undefined && !text(r.report), '"report" must be a URL or a path'],
  [r => !Array.isArray(r.findings), '"findings" must be a list'],
  [
    r => r.notes !== undefined && !(Array.isArray(r.notes) && r.notes.every(text)),
    '"notes" must be a list of lines',
  ],
]

const FINDING_CHECKS: Check[] = [
  [f => oneOf(PASSES)(f.pass), `"pass" must be one of ${PASSES.join(', ')}`],
  [f => oneOf(SEVERITIES)(f.severity), `"severity" must be one of ${SEVERITIES.join(', ')}`],
  [f => oneOf(STATES)(f.state), `"state" must be one of ${STATES.join(', ')}`],
  [
    f => !text(f.file) || isAbsolute(f.file) || normalize(f.file).startsWith('..'),
    '"file" must be a path inside the repo',
  ],
  [f => f.line !== undefined && count(f.line, 1), '"line" must be a line number'],
  [f => !text(f.finding), '"finding" is necessary'],
  [f => !text(f.remediation), '"remediation" is necessary'],
  [f => f.state !== 'fixed' && !text(f.reason), '"reason" is necessary for accepted and not-fixed'],
  [f => f.sha !== undefined && !SHA.test(String(f.sha)), '"sha" must be a commit SHA'],
  [f => f.id !== undefined && !text(f.id), '"id" must be a metric ID'],
]

function score(path: string, s: unknown): RoundRecord['score'] {
  if (s === undefined) return undefined
  const num = (v: unknown) => v === null || typeof v === 'number'
  const o = s as Raw
  if (typeof o !== 'object' || o === null || !num(o.before) || !num(o.after))
    throw new UsageError(`${path}: "score" must be {"before", "after"}, each a number or null`)
  return { before: o.before as number | null, after: o.after as number | null }
}

function readFindings(path: string, list: Raw[]): RoundFinding[] {
  return list.map((f, i) => {
    const bad =
      typeof f !== 'object' || f === null
        ? 'must be an object'
        : FINDING_CHECKS.find(([fails]) => fails(f))?.[1]
    if (bad)
      throw new UsageError(`${path}: finding ${i + 1} (${String(f?.file ?? 'no file')}): ${bad}`)
    return f as unknown as RoundFinding
  })
}

function readGates(path: string, gates: unknown): RoundRecord['gates'] {
  return (Array.isArray(gates) ? (gates as Raw[]) : []).map((g, i) => {
    if (!text(g?.command) || !text(g?.result))
      throw new UsageError(`${path}: gates ${i + 1} needs "command" and "result"`)
    return { command: g.command, result: g.result }
  })
}

/**
 * Reads and validates the round record that the agent wrote.
 *
 * @throws UsageError when the file is absent, is not JSON, or has a field that is not correct.
 */
export function readRecord(path: string): RoundRecord {
  let raw: Raw
  try {
    raw = JSON.parse(readFileSync(path, 'utf8')) as Raw
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
      throw new Error('not an object')
  } catch (e) {
    throw new UsageError(`cannot read the round record file ${path}: ${(e as Error).message}`)
  }
  const failed = RECORD_CHECKS.find(([fails]) => fails(raw))
  if (failed) throw new UsageError(`${path}: ${failed[1]}`)
  const findings = readFindings(path, raw.findings as Raw[])
  const gates = readGates(path, raw.gates)
  return {
    round: raw.round as number,
    ...(raw.rounds === undefined ? {} : { rounds: raw.rounds as number }),
    level: raw.level as string,
    commit: raw.commit as string | null,
    head: raw.head as string,
    ...(raw.score === undefined ? {} : { score: score(path, raw.score) }),
    gates,
    ...(raw.report === undefined ? {} : { report: raw.report as string }),
    ...(raw.notes === undefined ? {} : { notes: raw.notes as string[] }),
    findings,
  }
}
