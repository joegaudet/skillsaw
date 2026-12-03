import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { flag, parseArgs, required, type Args } from '../core/args'
import { UsageError, type Command, type IO } from '../core/command'
import { diffLines } from '../polish/diff'
import { realExec, type Exec } from '../polish/exec'
import { postReview, resolveRepo, type PostInput } from '../polish/post'
import { readRecord, type RoundFinding } from '../polish/record'
import { moveFinding, type Move } from '../polish/remap'
import { buildPlan } from '../polish/review'
import { readStack } from '../polish/stack'

const USAGE = `skillsaw polish <action>

  review --record FILE (--pr NUMBER | --base REF) [--repo OWNER/NAME] [--post] [--out FILE]
                       Build the GitHub review of one polish round from its round record: the round
                       table in the body, one inline comment for each finding on a line of the diff,
                       and one reply to each comment with the remediation.

  --record FILE        The round record, as JSON (polish-once/reference/round-comment.md).
  --pr NUMBER          The pull request. The diff comes from \`gh pr diff\`.
  --base REF           With no pull request: the diff is \`git diff REF...<head>\`.
  --repo OWNER/NAME    The GitHub repo. Default: the origin remote, else \`gh repo view\`.
  --post               Post the review, the replies, and resolve the thread of each finding that is
                       fixed or accepted. Prints the review URL. Needs --pr.
  --out FILE           With no --post: write the plan (the review and the replies) as JSON to FILE.
                       Default: print it.

  remap --record FILE (--pr NUMBER | --head REF) [--repo OWNER/NAME] [--write]
                       After a rebase: find the line of each finding at the new head by its anchor
                       (the snippet, else the symbol), and set the new head. A finding with no
                       anchor, or with an anchor that is not there, loses its line: it goes to the
                       body only. With no --write, print the changes only.

  stack [--repo OWNER/NAME]
                       List the pull requests of the stack of the current branch, bottom up, with
                       the base of each one: from \`gh stack view --json\`, else from the base
                       branch of each open pull request.`

interface DiffSource {
  cwd: string
  pr: string | undefined
  base: string | undefined
  head: string
  repo: string | undefined
}

/** The command that prints the diff of the round: of the pull request, else of the base and the head. */
function diffCommand(s: DiffSource): [string, string[]] {
  if (s.pr)
    return ['gh', ['pr', 'diff', s.pr, ...(s.repo ? ['--repo', s.repo] : []), '--color=never']]
  if (!s.base) throw new UsageError('polish review needs --pr NUMBER or --base REF')
  const git = ['-C', s.cwd, '-c', 'core.quotePath=false', 'diff', '--no-color', '--no-ext-diff']
  return ['git', [...git, `${s.base}...${s.head}`]]
}

/** The diff of the round. */
function diff(exec: Exec, s: DiffSource): string {
  const [cmd, args] = diffCommand(s)
  const res = exec(cmd, args)
  if (!res || res.code !== 0)
    throw new UsageError(`cannot get the diff: ${res?.stderr.trim() || `${cmd} is not installed`}`)
  return res.stdout
}

/** Posts the review. Returns the exit code: 1 when GitHub or gh fails. */
function post(exec: Exec, io: IO, input: Omit<PostInput, 'exec' | 'out'>): number {
  try {
    postReview({ ...input, exec, out: io.out })
    return 0
  } catch (e) {
    if (e instanceof UsageError) throw e
    io.err(`error: ${(e as Error).message}`)
    return 1
  }
}

/** Prints the plan, or writes it to `out`. */
function writePlan(io: IO, json: string, out: string | undefined): number {
  if (!out) {
    io.out(json)
    return 0
  }
  const path = isAbsolute(out) ? out : join(io.cwd, out)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${json}\n`)
  io.out(`Plan: ${out}`)
  return 0
}

function review(exec: Exec, args: Args, io: IO): number {
  const pr = flag(args, 'pr')
  if (pr !== undefined && !/^[1-9]\d*$/.test(pr))
    throw new UsageError('--pr must be a pull request number')
  if (args.flags.post && !pr) throw new UsageError('--post needs --pr NUMBER')
  const file = required(args, 'record')
  const record = readRecord(isAbsolute(file) ? file : join(io.cwd, file))
  const repo = flag(args, 'repo') ?? resolveRepo(exec, io.cwd)
  if (args.flags.post && !repo)
    throw new UsageError('cannot find the GitHub repo: give --repo OWNER/NAME')
  const source = { cwd: io.cwd, pr, base: flag(args, 'base'), head: record.head, repo }
  const lines = diffLines(diff(exec, source))
  if (args.flags.post) return post(exec, io, { record, lines, repo: repo!, pr: Number(pr) })
  return writePlan(
    io,
    JSON.stringify(buildPlan(record, { repo, lines }), null, 2),
    flag(args, 'out'),
  )
}

/** The full SHA of the new head: of the pull request, else of the ref. */
function newHead(exec: Exec, args: Args, cwd: string): string {
  const pr = flag(args, 'pr')
  const ref = flag(args, 'head')
  if (pr !== undefined) {
    if (!/^[1-9]\d*$/.test(pr)) throw new UsageError('--pr must be a pull request number')
    const repo = flag(args, 'repo') ?? resolveRepo(exec, cwd)
    if (!repo) throw new UsageError('cannot find the GitHub repo: give --repo OWNER/NAME')
    const r = exec('gh', ['api', `repos/${repo}/pulls/${pr}`, '--jq', '.head.sha'])
    if (!r || r.code !== 0)
      throw new UsageError(
        `cannot read pull request ${pr}: ${r?.stderr.trim() || 'gh is not installed'}`,
      )
    return r.stdout.trim()
  }
  if (ref === undefined) throw new UsageError('polish remap needs --pr NUMBER or --head REF')
  const r = exec('git', ['-C', cwd, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`])
  if (!r || r.code !== 0) throw new UsageError(`cannot find the commit ${ref}`)
  return r.stdout.trim()
}

function moveLine(f: RoundFinding, m: Move): string {
  if (m.to === undefined) return `${f.file}:${m.line} -> body (${m.why})`
  return `${f.file}:${m.line} -> ${m.to}${m.how === 'symbol' ? ` (symbol ${f.anchor!.symbol})` : ''}`
}

/** Moves the line of each finding to the new head by its anchor, and sets the new head. */
function remap(exec: Exec, args: Args, io: IO): number {
  const file = required(args, 'record')
  const path = isAbsolute(file) ? file : join(io.cwd, file)
  const record = readRecord(path)
  const head = newHead(exec, args, io.cwd)
  if (head === record.head) {
    io.out(`The record head is ${head} already. Nothing to change.`)
    return 0
  }
  // Change the raw JSON, so that each field that the validator does not know stays.
  const raw = JSON.parse(readFileSync(path, 'utf8')) as {
    head: string
    findings: { line?: number }[]
  }
  const show = (name: string) => {
    const r = exec('git', ['-C', io.cwd, 'show', `${head}:${name}`])
    return r?.code === 0 ? r.stdout : undefined
  }
  io.out(`head ${record.head} -> ${head}`)
  let lost = 0
  record.findings.forEach((f, i) => {
    if (!f.line) return
    const m = moveFinding({ ...f, line: f.line }, show(f.file))
    io.out(moveLine(f, m))
    if (m.to === undefined) {
      lost++
      delete raw.findings[i]!.line
    } else raw.findings[i]!.line = m.to
  })
  raw.head = head
  const count = `${lost} finding${lost === 1 ? ' goes' : 's go'} to the body.`
  if (!args.flags.write) {
    io.out(`${count} Give --write to change ${file}.`)
    return 0
  }
  writeFileSync(path, `${JSON.stringify(raw, null, 2)}\n`)
  io.out(`${count} Wrote ${file}.`)
  return 0
}

function stack(exec: Exec, args: Args, io: IO): number {
  readStack(exec, io.cwd, flag(args, 'repo')).forEach((p, i) =>
    io.out(
      `${i + 1}. ${p.number === undefined ? '(no pull request)' : `#${p.number}`} ${p.head} on ${p.base}`,
    ),
  )
  return 0
}

/** The `polish` command with a given runner of git and gh. Tests give a fake. */
export function polishCommand(exec: Exec): Command {
  return {
    name: 'polish',
    usage: USAGE,
    summary:
      'Post the findings of a polish round as a GitHub review, remap them after a rebase, list a stack',
    run(argv, io) {
      const args = parseArgs(argv, { booleans: ['post', 'write'] })
      const action = { review, remap, stack }[args.positionals[0] ?? '']
      if (action) return action(exec, args, io)
      throw new UsageError(
        'use `polish review`, `polish remap` or `polish stack`; run `skillsaw polish --help` for the arguments',
      )
    },
  }
}

export const command: Command = polishCommand(realExec)
