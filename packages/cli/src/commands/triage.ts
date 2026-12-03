import { relative } from 'node:path'
import { flag, parseArgs, required, type Args } from '../core/args'
import { printCheck } from '../core/check'
import { UsageError, type Command, type IO } from '../core/command'
import { today } from '../core/repo'
import { CONTINUE_REASON, ranked, score } from '../triage/core'
import {
  addItems,
  buildRun,
  checkRun,
  newRun,
  publishRecord,
  readRankable,
  setStatus,
  triageFolder,
} from '../triage/triage'

const USAGE = `skillsaw triage <action>

  new <slug> --title T --owner O [--scope S] [--date YYYY-MM-DD]
                      Make docs/triage/<date>-<slug>/ with triage.json and the page. The tracker
                      comes from the tracker config. Prints the folder.
  add <dir> --file items.json
                      Merge a JSON list of items by id. A new id comes in as pending. A known id
                      gets its title, url and signals again, and keeps its decision.
  next <dir> [--all]  Print the next item: id, score and title, then its reasons. A decided item
                      comes first, so a stopped run continues its writes; then the worst pending
                      item. --all prints each of them in that order. With no item to do: none.
  build <dir>…        Write the page from triage.json, and write the index again.
  check <dir>…        Print one line for each problem. Exit code 1: a run has a problem.
  status <dir> <open|done>
                      Set the status of the run. done needs each item applied or skipped.
  publish-record <dir> --url URL
                      Write the claude.ai link of the published page into triage.json (published),
                      with a changelog row, and build the page again.

  <dir>    The folder of a run, its index.html or its triage.json, relative to the repo root.`

const HINT =
  'use `triage new`, `add`, `next`, `build`, `check`, `status` or `publish-record`; run `skillsaw triage --help`'

interface Call {
  args: Args
  rest: string[]
  io: IO
}

const dirOf = (c: Call) => {
  if (!c.rest[0]) throw new UsageError(HINT)
  return triageFolder(c.io.cwd, c.rest[0])
}
const rel = (c: Call, p: string) => relative(c.io.cwd, p)

function runNew(c: Call): number {
  if (!c.rest[0]) throw new UsageError('triage new needs a slug')
  const dir = newRun(c.io.cwd, {
    slug: c.rest[0],
    title: required(c.args, 'title'),
    owner: required(c.args, 'owner'),
    scope: flag(c.args, 'scope'),
    date: flag(c.args, 'date') ?? today(),
  })
  c.io.out(rel(c, dir))
  return 0
}

function runAdd(c: Call): number {
  const dir = dirOf(c)
  const { added, updated } = addItems(c.io.cwd, dir, required(c.args, 'file'))
  c.io.out(`${rel(c, dir)}: ${added} added, ${updated} updated`)
  return 0
}

function runNext(c: Call): number {
  const run = readRankable(dirOf(c))
  const items = ranked(run)
  if (!items.length) {
    c.io.out('none')
    return 0
  }
  for (const item of c.args.flags.all === true ? items : items.slice(0, 1)) {
    const s = score(item, run.date)
    c.io.out(`${item.id}  ${s.score}  ${item.title}`)
    if (item.state === 'decided') c.io.out(`    ${CONTINUE_REASON}`)
    for (const r of s.reasons) c.io.out(`    ${r}`)
  }
  return 0
}

function runBuild(c: Call): number {
  if (!c.rest.length) throw new UsageError(HINT)
  for (const p of c.rest) c.io.out(`built ${rel(c, buildRun(c.io.cwd, triageFolder(c.io.cwd, p)))}`)
  return 0
}

function runCheck(c: Call): number {
  if (!c.rest.length) throw new UsageError(HINT)
  const failed = c.rest.map(p => printCheck(c.io, p, checkRun(c.io.cwd, triageFolder(c.io.cwd, p))))
  return failed.includes(true) ? 1 : 0
}

function runStatus(c: Call): number {
  const dir = dirOf(c)
  const status = c.rest[1]
  if (!status) throw new UsageError('triage status needs a status: open or done')
  setStatus(c.io.cwd, dir, status)
  c.io.out(`${rel(c, dir)}: ${status}`)
  return 0
}

function runPublishRecord(c: Call): number {
  const dir = dirOf(c)
  const url = required(c.args, 'url')
  publishRecord(c.io.cwd, dir, url)
  c.io.out(`${rel(c, dir)}: published at ${url}`)
  return 0
}

const ACTIONS = new Map<string | undefined, (c: Call) => number>([
  ['new', runNew],
  ['add', runAdd],
  ['next', runNext],
  ['build', runBuild],
  ['check', runCheck],
  ['status', runStatus],
  ['publish-record', runPublishRecord],
])

export const command: Command = {
  name: 'triage',
  usage: USAGE,
  summary:
    'Triage run: triage new <slug> --title T --owner O [--scope S] | add | next | build | check | status | publish-record',
  run(argv, io) {
    const args = parseArgs(argv, { booleans: ['all'] })
    const [action, ...rest] = args.positionals
    const handler = ACTIONS.get(action)
    if (!handler) throw new UsageError(HINT)
    return handler({ args, rest, io })
  },
}
