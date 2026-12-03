import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { flag, parseArgs, required, type Args } from '../core/args'
import { UsageError, type Command, type IO } from '../core/command'
import { diffLines } from '../polish/diff'
import { realExec, type Exec } from '../polish/exec'
import { postReview, resolveRepo, type PostInput } from '../polish/post'
import { readRecord } from '../polish/record'
import { buildPlan } from '../polish/review'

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
                       Default: print it.`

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

/** The `polish` command with a given runner of git and gh. Tests give a fake. */
export function polishCommand(exec: Exec): Command {
  return {
    name: 'polish',
    usage: USAGE,
    summary: 'Post the findings of a polish round as a GitHub review: polish review',
    run(argv, io) {
      const args = parseArgs(argv, { booleans: ['post'] })
      if (args.positionals[0] === 'review') return review(exec, args, io)
      throw new UsageError('use `polish review`; run `skillsaw polish --help` for the arguments')
    },
  }
}

export const command: Command = polishCommand(realExec)
