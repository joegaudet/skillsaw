// The pure logic of the ladders of polish rounds: the rung of a round record, the key of a branch
// and the parent of a ladder. Like core.ts, it reads no file and runs no program.
import { UsageError } from '../core/command'
import {
  splitParent,
  workItemRange,
  type Ladder,
  type ParentFrom,
  type Rung,
  type WorkItem,
} from './core'

/** What a rung needs from a round record (`polish/record.ts`). */
export interface RoundLike {
  round: number
  rounds?: number
  head: string
  report?: string
  score?: { before: number | null; after: number | null }
  findings: { severity: string; state: string }[]
}

/** What the parent finder needs from one page: its key, its repo path and its work items. */
export interface PageRef {
  key: string
  /** The repo path of the page file, such as `docs/prd/2026-12-02-slug/index.html`. */
  path: string
  workItems: WorkItem[]
}

/** The order of the severities in the open counts of a rung. */
const SEVERITY_ORDER = ['Critical', 'Important', 'Nit']

/** The key of the ladder of a branch in `artifacts`: `polish/` and the branch as a slug. */
export const ladderKey = (branch: string) =>
  `polish/${
    branch
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'head'
  }`

/** The rung of one round record, on a date and by an author. */
export function rungOf(r: RoundLike, at: { date: string; author: string }): Rung {
  const counts = new Map<string, number>()
  for (const f of r.findings)
    if (f.state === 'not-fixed') counts.set(f.severity, (counts.get(f.severity) ?? 0) + 1)
  const rank = (s: string) => {
    const i = SEVERITY_ORDER.indexOf(s)
    return i < 0 ? SEVERITY_ORDER.length : i
  }
  const open = Object.fromEntries([...counts].sort((a, b) => rank(a[0]) - rank(b[0])))
  return {
    round: r.round,
    ...(r.rounds === undefined ? {} : { rounds: r.rounds }),
    date: at.date,
    author: at.author,
    url: r.report ?? '',
    head: r.head.slice(0, 7),
    health: [r.score?.before ?? null, r.score?.after ?? null],
    open,
  }
}

/** The ladder with its keys in the order of the data model, and no key with no value. */
export function orderLadder(l: Ladder): Ladder {
  return {
    title: l.title,
    branch: l.branch,
    ...(l.pr === undefined ? {} : { pr: l.pr }),
    ...(l.prUrl ? { prUrl: l.prUrl } : {}),
    state: l.state,
    ...(l.closed ? { closed: l.closed } : {}),
    ...(l.parent === undefined ? {} : { parent: l.parent }),
    ...(l.parentFrom === undefined ? {} : { parentFrom: l.parentFrom }),
    rungs: l.rungs,
  }
}

/** The ladder with the rung: it replaces a rung of the same round. The rungs stay in round order. */
export function putRung(l: Ladder, rung: Rung): Ladder {
  const rungs = [...l.rungs.filter(r => r.round !== rung.round), rung]
  return { ...l, rungs: rungs.sort((a, b) => a.round - b.round) }
}

const SCHEME = /^[a-z][a-z0-9+.-]*:/i
const WI = /^WI-\d+$/

/** A repo path with no `./`, no `/index.html` and no `/` at the end. */
const bare = (path: string) =>
  path
    .replace(/^\.?\//, '')
    .replace(/[?].*$/, '')
    .replace(/\/index\.html$/, '')
    .replace(/\/+$/, '')

/** The page of a repo path, a page folder or a key. */
const pageAt = (pages: PageRef[], path: string) => {
  let target = path
  try {
    target = decodeURIComponent(path)
  } catch {
    // A path that is not URL-encoded stays as it is.
  }
  const want = bare(target)
  return pages.find(p => p.key === want || bare(p.path) === want)
}

/**
 * The parent of `--parent`: a page folder, a page file or a key, and an optional `#WI-n`.
 *
 * @throws UsageError when it names no page, or a work item that is not on the PRD.
 */
export function resolveParent(given: string, pages: PageRef[]): string {
  const [target, wi] = splitParent(given.trim())
  const ref = pageAt(pages, target)
  if (!ref)
    throw new UsageError(
      `--parent ${given}: ${target} is not a page of the tree: give a page folder, such as docs/prd/2026-12-02-slug, or its key`,
    )
  if (!wi) return ref.key
  if (!ref.workItems.some(w => w.id === wi))
    throw new UsageError(
      `--parent ${given}: ${wi} is not a work item of ${ref.key}: it has ${workItemRange(ref.workItems)}`,
    )
  return `${ref.key}#${wi}`
}

/** The input of the parent finder: the pull request, the pages and where the pages are published. */
export interface ParentInput {
  /** The body of the pull request. */
  body?: string
  branch: string
  pages: PageRef[]
  /** `tracker.pagesUrl` of the config. */
  pagesUrl?: string
  /** `published` of tree.json. */
  published: Record<string, { url: string }>
  /** The GitHub repo, `owner/name`: a GitHub link of a page counts only for this repo. */
  repo?: string
}

/** Each link of a Markdown text: link targets, http(s) URLs and repo paths, in text order. */
function linksOf(text: string): string[] {
  const re =
    /\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)|(https?:\/\/[^\s<>()[\]"'`]+)|((?:\.{0,2}\/)?[\w.-]+(?:\/[\w.-]+)+\/?(?:#WI-\d+)?)/g
  return [...text.matchAll(re)].map(m => (m[1] ?? m[2] ?? m[3]!).replace(/[.,;:!?]+$/, ''))
}

/** A URL with no fragment, no query and no `/` at the end, for a compare. */
const plainUrl = (url: string) =>
  url
    .replace(/[#?].*$/, '')
    .replace(/\/+$/, '')
    .toLowerCase()

/** The parent that one link of the body names, or undefined. */
function parentOfLink(href: string, input: ParentInput): string | undefined {
  const [raw, frag] = splitParent(href)
  let ref: PageRef | undefined
  const published = Object.entries(input.published).find(
    ([, p]) => typeof p?.url === 'string' && plainUrl(p.url) === plainUrl(raw),
  )
  const base = input.pagesUrl?.replace(/\/+$/, '')
  const blob = raw.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/blob\/[^/]+\/(.+)$/)
  if (published) ref = input.pages.find(p => p.key === published[0])
  else if (base && raw.startsWith(`${base}/`)) ref = pageAt(input.pages, raw.slice(base.length + 1))
  else if (blob && (!input.repo || blob[1]!.toLowerCase() === input.repo.toLowerCase()))
    ref = pageAt(input.pages, blob[2]!)
  else if (!SCHEME.test(raw) && !raw.startsWith('//')) ref = pageAt(input.pages, raw)
  if (!ref) return undefined
  return frag && WI.test(frag) && ref.workItems.some(w => w.id === frag)
    ? `${ref.key}#${frag}`
    : ref.key
}

/** The work item whose `data-issue` is a ticket URL of the body, or has the ticket key of the branch. */
function parentOfTicket(input: ParentInput): string | undefined {
  const items = input.pages.flatMap(p =>
    p.workItems.filter(w => /^https?:\/\//.test(w.issue)).map(w => ({ key: p.key, w })),
  )
  const urls = linksOf(input.body ?? '')
    .filter(u => /^https?:\/\//.test(u))
    .map(plainUrl)
  const sameTicket = (issue: string) =>
    urls.some(u => u === issue || issue.startsWith(`${u}/`) || u.startsWith(`${issue}/`))
  const byUrl = items.find(i => sameTicket(plainUrl(i.w.issue)))
  if (byUrl) return `${byUrl.key}#${byUrl.w.id}`
  const keys = input.branch.match(/[a-z][a-z0-9]*-\d+/gi) ?? []
  const byKey = items.find(i => keys.some(k => new RegExp(`/${k}(?:[/#?]|$)`, 'i').test(i.w.issue)))
  return byKey ? `${byKey.key}#${byKey.w.id}` : undefined
}

/**
 * The parent of a new ladder: the first link of the pull request body to a page of this repo,
 * else the work item of the ticket. Undefined: the ladder goes to the Maintenance group.
 */
export function findParent(input: ParentInput): { parent: string; from: ParentFrom } | undefined {
  for (const href of linksOf(input.body ?? '')) {
    const parent = parentOfLink(href, input)
    if (parent) return { parent, from: 'pr-body' }
  }
  const ticket = parentOfTicket(input)
  return ticket ? { parent: ticket, from: 'ticket' } : undefined
}
