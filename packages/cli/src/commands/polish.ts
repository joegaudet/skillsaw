import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, posix } from 'node:path'
import { flag, parseArgs, required, type Args } from '../core/args'
import { printCheck } from '../core/check'
import { UsageError, type Command, type IO } from '../core/command'
import { CONFIG_PATH, loadConfig, saveConfig } from '../core/config'
import { today } from '../core/repo'
import { installation, readApp, readKey, realAppDeps, appToken, type AppDeps } from '../polish/app'
import { diffLines } from '../polish/diff'
import { ladderAdd, ladderSync } from '../polish/ladder'
import { realExec, type Exec } from '../polish/exec'
import { changedFiles, missingGuides, reviewGuides } from '../polish/guides'
import { postReview, resolveRepo, type PostInput } from '../polish/post'
import {
  NO_REPORT_PAGE,
  readRecord,
  recordBlocks,
  reportKey,
  type RoundFinding,
  type RoundRecord,
} from '../polish/record'
import { moveFinding, type Move } from '../polish/remap'
import { buildPlan, type ReviewFacts } from '../polish/review'
import { readStack } from '../polish/stack'
import { formatProblem, lintBlocks } from '../prose/prose'
import { readHistory } from '../quality/report'
import { reportPage, reviewPlace } from '../tree/tree'

const USAGE = `skillsaw polish <action>

  review --record FILE (--pr NUMBER | --base REF) [--repo OWNER/NAME] [--post] [--out FILE]
                       Build the GitHub review of one polish round from its round record: the round
                       table in the body, one inline comment for each finding on a line of the diff,
                       and one reply to each comment with the state and the remediation. The body
                       starts with the polish marker: an HTML comment with the round and the page key
                       of the report, <!-- skillsaw:polish {"round":2,"report":"quality/<folder>"} -->.
                       "report" can be the page key of a report in the quality folder: the review
                       links it in the bundle (tree.json), else under tracker.pagesUrl, else gives
                       its path, also in a line after the round table. Exit code 1: the text of the
                       record is not STE (\`prose check\`), "guides" does not list a review guide of
                       the diff (\`polish guides\`), or the page key names no report page; nothing
                       posts.

  --record FILE        The round record, as JSON (polish-once/reference/round-comment.md).
  --pr NUMBER          The pull request. The diff comes from \`gh pr diff\`.
  --base REF           With no pull request: the diff is \`git diff REF...<head>\`.
  --repo OWNER/NAME    The GitHub repo. Default: the origin remote, else \`gh repo view\`.
  --post               Post the review and the replies. No thread is resolved, so each finding stays
                       open and expanded. Prints the review URL. Needs --pr. Posts as the GitHub
                       App of \`polish app\`; with no app, posts as you with a skillsaw line.
  --out FILE           With no --post: write the plan (the review and the replies) as JSON to FILE.
                       Default: print it.

  guides (--pr NUMBER | --base REF) [--repo OWNER/NAME]
                       Print the review guides of the diff, one path on each line: each REVIEW.md, in
                       any case, in the root of the repo and in each folder above a changed file. The
                       changed files include the changes that are not committed and the new files.

  remap --record FILE (--pr NUMBER | --head REF) [--repo OWNER/NAME] [--write]
                       After a rebase: find the line of each finding at the new head by its anchor
                       (the snippet, else the symbol), and set the new head. A finding with no
                       anchor, or with an anchor that is not there, loses its line: it goes to the
                       body only. With no --write, print the changes only.

  app [--repo OWNER/NAME]
                       Print who posts the review: the GitHub App and the repo it is installed on,
                       or you. With no app, print the steps to make one. The app ID comes from
                       polish.app.id, or SKILLSAW_APP_ID. The private key comes from
                       SKILLSAW_APP_KEY (the PEM text or a .pem file), else from
                       ~/.config/skillsaw/<slug>.pem. A key never goes in the config.

  app set --id NUMBER [--slug NAME]
                       Write polish.app (the app ID, and the name in its URL; default
                       skillsaw-review) into .skillsaw/config.json.

  stack [--repo OWNER/NAME]
                       List the pull requests of the stack of the current branch, bottom up, with
                       the base of each one: from \`gh stack view --json\`, else from the base
                       branch of each open pull request.

  ladder add --record FILE [--parent DIR[#WI-n]] [--pr NUMBER] [--repo OWNER/NAME]
                       Record the round as one rung of the ladder of the current branch, in
                       "artifacts" of tree.json, then build the tree. "report" of the record must be
                       the claude.ai URL of the published report, or the page key of its report page
                       in the quality folder (report=repo): the tree then places that page under the
                       page of the parent. At the first rung, the parent is --parent, else the first
                       link of the PR body to a page of the repo, else the work item whose
                       data-issue is the ticket of the PR. No parent: the Maintenance group. A later
                       rung keeps the parent, unless it gives --parent.
                       Prints each file that it wrote: the commit of the round stages them.

  ladder sync [--repo OWNER/NAME]
                       Read the state of the pull request of each open ladder with gh, and write
                       it: open, merged or closed, with the date. Exit code 1 with no gh.`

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

const NO_APP = 'polish: no GitHub App is set up, so the review posts as you. See "polish app".'
const GUIDE_PROBLEM =
  'a review guide of the diff. Read it, check the diff against it, then add its path to "guides".'

const checkPr = (pr: string | undefined) => {
  if (pr !== undefined && !/^[1-9]\d*$/.test(pr))
    throw new UsageError('--pr must be a pull request number')
}

/** The output of a git command in the repo, or '' when it fails. */
function git(exec: Exec, cwd: string, args: string[]): string {
  const res = exec('git', ['-C', cwd, '-c', 'core.quotePath=false', ...args])
  return res && res.code === 0 ? res.stdout : ''
}

/** Prints the review guides of the diff, of the changes that are not committed and of new files. */
function guides(exec: Exec, args: Args, io: IO): number {
  const pr = flag(args, 'pr')
  checkPr(pr)
  const base = flag(args, 'base')
  if (!pr && !base) throw new UsageError('polish guides needs --pr NUMBER or --base REF')
  const repo = pr ? (flag(args, 'repo') ?? resolveRepo(exec, io.cwd)) : undefined
  const files = [
    ...changedFiles(diff(exec, { cwd: io.cwd, pr, base, head: 'HEAD', repo })),
    ...changedFiles(git(exec, io.cwd, ['diff', '--no-color', '--no-ext-diff', 'HEAD'])),
    ...git(exec, io.cwd, ['ls-files', '--others', '--exclude-standard'])
      .split('\n')
      .filter(Boolean),
  ]
  const found = reviewGuides(io.cwd, files)
  io.out(found.length ? found.join('\n') : 'No REVIEW.md applies to this diff.')
  return 0
}

/** The installation token of the app of the config, or undefined when there is no app. */
async function token(deps: AppDeps, io: IO, repo: string): Promise<string | undefined> {
  const app = readApp(loadConfig(io.cwd).raw, deps.env)
  if (!app) {
    io.err(NO_APP)
    return undefined
  }
  return appToken(app, readKey(app, deps, io.cwd), repo, deps)
}

/** Posts the review. Returns the exit code: 1 when GitHub or gh fails. */
async function post(
  exec: Exec,
  deps: AppDeps,
  io: IO,
  input: Omit<PostInput, 'exec' | 'out' | 'token'>,
): Promise<number> {
  try {
    const t = await token(deps, io, input.repo)
    postReview({ ...input, exec, out: io.out, ...(t ? { token: t } : {}) })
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

/**
 * The facts of the round that the record does not have: the base (of --base, else of the last
 * quality report of the branch) and where the branch leaves it, the date (of the rung of the
 * round, else of the head commit, else today), and the place of the round in the knowledge base.
 */
function reviewFacts(
  exec: Exec,
  cwd: string,
  record: RoundRecord,
  base: string | undefined,
  now: () => number,
): ReviewFacts {
  const branch = git(exec, cwd, ['branch', '--show-current']).trim()
  const place = branch ? reviewPlace(cwd, branch, record.round) : undefined
  const ref =
    base ??
    (branch
      ? readHistory(cwd)
          .runs.filter(r => r.branch === branch)
          .at(-1)?.base
      : undefined)
  const sha = ref ? git(exec, cwd, ['merge-base', ref, record.head]).trim().slice(0, 9) : ''
  const day = git(exec, cwd, ['show', '-s', '--format=%cs', record.head]).trim()
  return {
    date: place?.date ?? (/^\d{4}-\d{2}-\d{2}$/.test(day) ? day : today(new Date(now()))),
    ...(ref ? { base: { ref, ...(sha ? { sha } : {}) } } : {}),
    ...(place ? { place } : {}),
  }
}

function review(exec: Exec, args: Args, io: IO, deps: AppDeps): Promise<number> | number {
  const pr = flag(args, 'pr')
  checkPr(pr)
  if (args.flags.post && !pr) throw new UsageError('--post needs --pr NUMBER')
  const file = required(args, 'record')
  const record = readRecord(isAbsolute(file) ? file : join(io.cwd, file))
  // People read this text on the pull request: it must be STE before the plan or the post.
  const prose = lintBlocks(recordBlocks(record)).map(formatProblem)
  if (prose.length) return printCheck(io, file, prose) ? 1 : 0
  // A page key must name a report page of the quality folder, so the link of the review opens.
  const key = reportKey(record)
  const page = key ? reportPage(io.cwd, key) : undefined
  if (page && !existsSync(join(io.cwd, page.path)))
    return printCheck(io, file, [`${posix.dirname(page.path)}: ${NO_REPORT_PAGE}`]) ? 1 : 0
  const repo = flag(args, 'repo') ?? resolveRepo(exec, io.cwd)
  if (args.flags.post && !repo)
    throw new UsageError('cannot find the GitHub repo: give --repo OWNER/NAME')
  const source = { cwd: io.cwd, pr, base: flag(args, 'base'), head: record.head, repo }
  const text = diff(exec, source)
  // The code review must read each review guide of the diff before the review posts.
  const missing = missingGuides(reviewGuides(io.cwd, changedFiles(text)), record.guides)
  if (missing.length)
    return printCheck(
      io,
      file,
      missing.map(g => `${g}: ${GUIDE_PROBLEM}`),
    )
      ? 1
      : 0
  const lines = diffLines(text)
  const facts = {
    ...reviewFacts(exec, io.cwd, record, flag(args, 'base'), deps.now),
    ...(page ? { report: page } : {}),
  }
  if (args.flags.post)
    return post(exec, deps, io, { record, lines, repo: repo!, pr: Number(pr), facts })
  return writePlan(
    io,
    JSON.stringify(buildPlan(record, { repo, lines, facts }), null, 2),
    flag(args, 'out'),
  )
}

/** The full SHA of the new head: of the pull request, else of the ref. */
function newHead(exec: Exec, args: Args, cwd: string): string {
  const pr = flag(args, 'pr')
  const ref = flag(args, 'head')
  checkPr(pr)
  if (pr !== undefined) {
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

const SETUP = `To post the review as the app skillsaw-review, do these steps one time:

1. Create a GitHub App at https://github.com/settings/apps/new. Give it the name skillsaw-review.
   Clear "Active" under Webhook. Give it these repository permissions:
   Pull requests: Read and write; Contents: Read-only; Metadata: Read-only.
2. In the settings of the app, generate a private key. Save it at
   ~/.config/skillsaw/skillsaw-review.pem.
3. Install the app on the repo, or on the org of the repo.
4. Run \`npx @skillsaw/cli polish app set --id <APP ID>\`. This writes polish.app.id into
   .skillsaw/config.json. The settings page of the app shows the app ID.
5. Run \`npx @skillsaw/cli polish app\` again. It must show the app.`

/** Prints who posts the review, or the steps to make the app. */
async function app(exec: Exec, args: Args, io: IO, deps: AppDeps): Promise<number> {
  if (args.positionals[1] === 'set') return appSet(args, io)
  const a = readApp(loadConfig(io.cwd).raw, deps.env)
  if (!a) {
    io.out(`Posts as: you (no app is set up)\n\n${SETUP}`)
    return 0
  }
  const repo = flag(args, 'repo') ?? resolveRepo(exec, io.cwd)
  if (!repo) throw new UsageError('cannot find the GitHub repo: give --repo OWNER/NAME')
  try {
    await installation(a, readKey(a, deps, io.cwd), repo, deps)
  } catch (e) {
    if (e instanceof UsageError) throw e
    io.err(`error: ${(e as Error).message}`)
    return 1
  }
  io.out(`Posts as: app ${a.slug} (id ${a.id}), installed on ${repo}`)
  return 0
}

/** Writes polish.app into the config. With no --slug, an earlier slug stays. */
function appSet(args: Args, io: IO): number {
  const id = required(args, 'id')
  if (!/^[1-9]\d*$/.test(id)) throw new UsageError('--id must be the app ID, a positive integer')
  const old = ((loadConfig(io.cwd).raw.polish ?? {}) as { app?: { slug?: unknown } }).app?.slug
  const slug = flag(args, 'slug') ?? old
  const given = { id: Number(id), ...(slug === undefined ? {} : { slug }) }
  const checked = readApp({ polish: { app: given } }, {})!
  const polish = (loadConfig(io.cwd).raw.polish ?? {}) as Record<string, unknown>
  saveConfig(io.cwd, { polish: { ...polish, app: given } })
  io.out(`Wrote polish.app into ${CONFIG_PATH}: id ${checked.id}, slug ${checked.slug}.`)
  return 0
}

/** `polish ladder add` or `polish ladder sync`. */
function ladder(exec: Exec, args: Args, io: IO, deps: AppDeps): number {
  const action = args.positionals[1]
  if (action === 'add') return ladderAdd(exec, args, io, deps.now)
  if (action === 'sync') return ladderSync(exec, args, io)
  throw new UsageError('use `polish ladder add` or `polish ladder sync`')
}

/** The `polish` command with a given runner of git and gh, and of the app. Tests give fakes. */
export function polishCommand(exec: Exec, deps: AppDeps = realAppDeps()): Command {
  return {
    name: 'polish',
    usage: USAGE,
    summary:
      'Post the findings of a polish round as a GitHub review, list the review guides of a diff, remap the findings after a rebase, list a stack, show who posts, record the rounds in the knowledge base',
    run(argv, io) {
      const args = parseArgs(argv, { booleans: ['post', 'write'] })
      const action = { review, guides, remap, stack, app, ladder }[args.positionals[0] ?? '']
      if (action) return action(exec, args, io, deps)
      throw new UsageError(
        'use `polish review`, `polish guides`, `polish remap`, `polish stack`, `polish app` or `polish ladder`; run `skillsaw polish --help` for the arguments',
      )
    },
  }
}

export const command: Command = polishCommand(realExec)
