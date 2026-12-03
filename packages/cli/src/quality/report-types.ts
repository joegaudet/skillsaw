export const LEVELS = ['Important', 'Nit', 'Good'] as const
export type Level = (typeof LEVELS)[number]

/** One finding of the review. `reference/findings.md` of the code-quality skill gives the schema. */
export interface Finding {
  /** The metric ID, or the name of the smell. */
  id: string
  level: Level
  file: string
  line?: number
  /** The tool output, or the value or change that the code permits and that must not occur. */
  evidence: string
  /** One sentence. Necessary for Important and Nit. */
  fix?: string
  /** The value and the threshold, when a tool measured it: `CC 14 > 10`. */
  measured?: string
}

/**
 * A finding that the team keeps as it is, with a reason. It matches each finding with the same
 * `id` and `file`, and with the same function `name` or `line` when the entry gives one.
 */
export interface Accepted {
  id: string
  file: string
  /** The name of the function. It stays correct when lines move between two rounds. */
  name?: string
  line?: number
  reason: string
  /** The person who accepted the finding. */
  by: string
}

/** One run of `quality report`, as `.skillsaw/quality-history.json` keeps it. */
export interface HistoryRun {
  /** The folder of the report page of this run. Absent on a run of an earlier version. */
  id?: string
  /** When the report was built. */
  time: string
  /** The commit date of `head`. The trend shows the points in this order. Absent on a run of an earlier version. */
  commitTime?: string
  date: string
  branch: string
  head: string
  base: string
  score: number | null
  direction: string
  /** The open findings of each level. An accepted finding is in `accepted` only. */
  important: number
  nit: number
  good: number
  accepted?: number
  author: string
}

export interface Findings {
  owner?: string
  findings: Finding[]
  accepted: Accepted[]
  commands: { command: string; result: string }[]
  /** `source`: User, Code (with the path), the name of a document, or Assumption. */
  interview: { question: string; answer: string; source: string }[]
}

export const HISTORY_PATH = '.skillsaw/quality-history.json'
export const SECTIONS = [
  'summary',
  'matrix',
  'findings',
  'trend',
  'coupling',
  'glossary',
  'interview',
  'changelog',
]

export const text = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
