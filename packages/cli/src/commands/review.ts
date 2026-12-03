import { dirname, relative } from 'node:path'
import { flag, parseArgs, required, type Args } from '../core/args'
import { printCheck } from '../core/check'
import { UsageError, type Command, type IO } from '../core/command'
import { today } from '../core/repo'
import { newRound, publishRecord, removeStep, setStatus } from '../design-review/actions'
import { buildReview } from '../design-review/build'
import { checkReview } from '../design-review/check'
import { estimateMinutes } from '../design-review/core'
import { newReview } from '../design-review/new'
import { inviteText, progressLines, summaryText } from '../design-review/report'
import { mergeResponses, progressRecords } from '../design-review/responses'
import { readResponses, readReview, reviewFolder } from '../design-review/review'

const USAGE = `skillsaw review <action>

  new <slug> --title T --owner O [--purpose P] [--deadline YYYY-MM-DD] [--date YYYY-MM-DD]
      [--from-prd DIR --decisions DEC-1,DEC-3] [--from-one-pager DIR]
                      Make docs/design-reviews/<date>-<slug>/ with review.json and the page. Draft one
                      step for each decision card and for each screen with two mock-ups or more, and
                      link the PRD cards and the one-pager to the review.
  build <dir>…        Copy the stage files into stages/, write the page from review.json and
                      responses.json, and write the index again.
  check <dir>…        Print one line for each problem. Exit code 1: a review has a problem.
  status <dir> <open|closed|applied>
                      Move the review to the next status. open opens round 1.
  close <dir>         The same as \`status <dir> closed\`.
  round <dir>         Open a new round with the steps that changed since the last round.
  remove-step <dir> <id>
                      Remove a step of a draft review, and its "In review" link from the PRD card
                      or the one-pager.
  publish-record <dir> --url URL
                      Write the claude.ai link of the published page into review.json (published),
                      with a changelog row, and build the page again.
  merge <dir> [file…] [--snapshot FILE] [--closed-at ISO] [--anonymous] [--force-open]
                      Merge responses/*.json, the files and the results/all snapshot into
                      responses.json. The newest record of each reviewer and round wins. A file of
                      responses/ is a typed name; a claude.ai id comes only from an export file
                      (the document id) or the snapshot. An export record from after the close is
                      dropped. --anonymous writes "Reviewer 1…n". An open review needs --force-open:
                      responses.json is in the repo, so the answers of the open round would leak.
  progress <dir> [file…]
                      Print who answered and how far in the current round. Writes nothing.
  summary <dir>       Print the progress, and for each step the counts, the split and the notes by role.
  invite <dir> [--link URL]
                      Print the invite text: with the link of the published page, or with the folder.

  <dir>    The folder of a review, its index.html or its review.json, relative to the repo root.`

const HINT =
  'use `review new`, `build`, `check`, `status`, `close`, `round`, `remove-step`, `publish-record`, `merge`, `progress`, `summary` or `invite`; run `skillsaw review --help`'

interface Call {
  args: Args
  rest: string[]
  io: IO
}

const dirOf = (c: Call) => {
  if (!c.rest[0]) throw new UsageError(HINT)
  return reviewFolder(c.io.cwd, c.rest[0])
}
const rel = (c: Call, p: string) => relative(c.io.cwd, p)

function runNew(c: Call): number {
  if (!c.rest[0]) throw new UsageError('review new needs a slug')
  const decisions = flag(c.args, 'decisions')
  const page = newReview(c.io.cwd, {
    slug: c.rest[0],
    title: required(c.args, 'title'),
    owner: required(c.args, 'owner'),
    date: flag(c.args, 'date') ?? today(),
    purpose: flag(c.args, 'purpose'),
    deadline: flag(c.args, 'deadline'),
    fromPrd: flag(c.args, 'from-prd'),
    decisions: decisions
      ?.split(',')
      .map(s => s.trim())
      .filter(Boolean),
    fromOnePager: flag(c.args, 'from-one-pager'),
  })
  const steps = readReview(dirname(page)).steps
  const minutes = estimateMinutes(steps)
  c.io.out(rel(c, page))
  c.io.err(
    `notice: the draft has ${steps.length} ${steps.length === 1 ? 'step' : 'steps'} and takes about ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}. Edit review.json, then get the approval of the owner for the step list.`,
  )
  return 0
}

function runBuild(c: Call): number {
  if (!c.rest.length) throw new UsageError(HINT)
  for (const p of c.rest)
    c.io.out(`built ${rel(c, buildReview(c.io.cwd, reviewFolder(c.io.cwd, p)))}`)
  return 0
}

function runCheck(c: Call): number {
  if (!c.rest.length) throw new UsageError(HINT)
  const failed = c.rest.map(p => {
    const { errors, warnings } = checkReview(c.io.cwd, reviewFolder(c.io.cwd, p))
    for (const w of warnings) c.io.err(`warning: ${p}: ${w}`)
    return printCheck(c.io, p, errors)
  })
  return failed.includes(true) ? 1 : 0
}

function runStatus(c: Call, status = c.rest[1]): number {
  const dir = dirOf(c)
  if (!status) throw new UsageError('review status needs a status: open, closed or applied')
  setStatus(c.io.cwd, dir, status)
  c.io.out(`${rel(c, dir)}: ${status}`)
  return 0
}

function runRound(c: Call): number {
  const dir = dirOf(c)
  const changed = newRound(c.io.cwd, dir)
  c.io.out(
    `${rel(c, dir)}: round ${readReview(dir).rounds.at(-1)!.n} is open for ${changed.join(', ')}`,
  )
  return 0
}

function runRemoveStep(c: Call): number {
  const dir = dirOf(c)
  if (!c.rest[1]) throw new UsageError('review remove-step needs the id of a step')
  removeStep(c.io.cwd, dir, c.rest[1])
  c.io.out(`${rel(c, dir)}: removed the step ${c.rest[1]}`)
  return 0
}

function runPublishRecord(c: Call): number {
  const dir = dirOf(c)
  const url = required(c.args, 'url')
  publishRecord(c.io.cwd, dir, url)
  c.io.out(`${rel(c, dir)}: published at ${url}`)
  return 0
}

function runMerge(c: Call): number {
  const dir = dirOf(c)
  const { records, warnings, read } = mergeResponses(c.io.cwd, dir, {
    files: c.rest.slice(1),
    snapshot: flag(c.args, 'snapshot'),
    closedAt: flag(c.args, 'closed-at'),
    forceOpen: c.args.flags['force-open'] === true,
    anonymous: c.args.flags.anonymous === true,
  })
  for (const w of warnings) c.io.err(`warning: ${w}`)
  const people = new Set(records.map(r => r.reviewer)).size
  c.io.out(
    `${rel(c, dir)}/responses.json: ${records.length} ${records.length === 1 ? 'record' : 'records'} of ${people} ${people === 1 ? 'reviewer' : 'reviewers'}, from ${read} ${read === 1 ? 'file' : 'files'}`,
  )
  return 0
}

function runProgress(c: Call): number {
  const { review, records, warnings } = progressRecords(c.io.cwd, dirOf(c), c.rest.slice(1))
  for (const w of warnings) c.io.err(`warning: ${w}`)
  c.io.out(progressLines(review, records).join('\n'))
  return 0
}

function runSummary(c: Call): number {
  const dir = dirOf(c)
  c.io.out(summaryText(readReview(dir), readResponses(dir) ?? []))
  return 0
}

function runInvite(c: Call): number {
  const dir = dirOf(c)
  c.io.out(inviteText(readReview(dir), { link: flag(c.args, 'link'), path: rel(c, dir) }))
  return 0
}

const ACTIONS = new Map<string | undefined, (c: Call) => number>([
  ['new', runNew],
  ['build', runBuild],
  ['check', runCheck],
  ['status', c => runStatus(c)],
  ['close', c => runStatus(c, 'closed')],
  ['round', runRound],
  ['remove-step', runRemoveStep],
  ['publish-record', runPublishRecord],
  ['merge', runMerge],
  ['progress', runProgress],
  ['summary', runSummary],
  ['invite', runInvite],
])

export const command: Command = {
  name: 'review',
  usage: USAGE,
  summary:
    'Design review: review new <slug> --title T --owner O [--from-prd DIR --decisions …] [--from-one-pager DIR] | build | check | status | close | round | remove-step | publish-record | merge | progress | summary | invite',
  run(argv, io) {
    let args: Args
    try {
      args = parseArgs(argv, { booleans: ['force-open', 'anonymous'] })
    } catch (e) {
      throw new UsageError((e as Error).message)
    }
    const [action, ...rest] = args.positionals
    const handler = ACTIONS.get(action)
    if (!handler) throw new UsageError(HINT)
    return handler({ args, rest, io })
  },
}
