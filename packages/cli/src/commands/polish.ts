import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { flag, parseArgs, required, type Args } from '../core/args'
import { UsageError, type Command, type IO } from '../core/command'
import { diffLines } from '../polish/diff'
import { realExec, type Exec } from '../polish/exec'
import { postReview, resolveRepo } from '../polish/post'
import { readRecord, type RoundRecord } from '../polish/record'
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

/** The diff of the round: of the pull request, else of the base and the head of the record. */
function diff(exec: Exec, io: IO, args: Args, r: RoundRecord, repo: string | undefined): string {
  const pr = flag(args, 'pr')
  const base = flag(args, 'base')
  const res = pr
    ? exec('gh', ['pr', 'diff', pr, ...(repo ? ['--repo', repo] : []), '--color=never'])
    : base
      ? exec('git', [
          '-C',
          io.cwd,
          '-c',
          'core.quotePath=false',
          'diff',
          '--no-color',
          '--no-ext-diff',
          `${base}...${r.head}`,
        ])
      : undefined
  if (res === undefined) throw new UsageError('polish review needs --pr NUMBER or --base REF')
  if (!res || res.code !== 0)
    throw new UsageError(
      `cannot get the diff: ${res?.stderr.trim() || `${pr ? 'gh' : 'git'} is not installed`}`,
    )
  return res.stdout
}

function review(exec: Exec, args: Args, io: IO): number {
  const inRepo = (p: string) => (isAbsolute(p) ? p : join(io.cwd, p))
  const pr = flag(args, 'pr')
  if (pr !== undefined && !/^[1-9]\d*$/.test(pr))
    throw new UsageError('--pr must be a pull request number')
  if (args.flags.post && !pr) throw new UsageError('--post needs --pr NUMBER')
  const record = readRecord(inRepo(required(args, 'record')))
  const repo = flag(args, 'repo') ?? resolveRepo(exec, io.cwd)
  if (args.flags.post && !repo)
    throw new UsageError('cannot find the GitHub repo: give --repo OWNER/NAME')
  const lines = diffLines(diff(exec, io, args, record, repo))
  if (args.flags.post) {
    try {
      postReview({ record, lines, repo: repo!, pr: Number(pr), exec, out: io.out })
    } catch (e) {
      if (e instanceof UsageError) throw e
      io.err(`error: ${(e as Error).message}`)
      return 1
    }
    return 0
  }
  const json = JSON.stringify(buildPlan(record, { repo, lines }), null, 2)
  const out = flag(args, 'out')
  if (!out) {
    io.out(json)
    return 0
  }
  mkdirSync(dirname(inRepo(out)), { recursive: true })
  writeFileSync(inRepo(out), `${json}\n`)
  io.out(`Plan: ${out}`)
  return 0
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
