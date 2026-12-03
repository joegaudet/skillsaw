// Posts the review of a polish round to GitHub. Each call goes through `gh api`.
import { UsageError } from '../core/command'
import { githubRepo } from '../core/tracker'
import type { Exec } from './exec'
import type { RoundRecord } from './record'
import { buildPlan, inlineFindings, type Plan, type PlanContext } from './review'

/** The GitHub repo of `origin`, else of `gh repo view` (run in the current folder), else undefined. */
export function resolveRepo(exec: Exec, cwd: string): string | undefined {
  const remote = exec('git', ['-C', cwd, 'remote', 'get-url', 'origin'])
  const fromRemote = remote?.code === 0 ? githubRepo(remote.stdout) : undefined
  if (fromRemote) return fromRemote
  const view = exec('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'])
  return view?.code === 0 && view.stdout.trim() ? view.stdout.trim() : undefined
}

/** A refusal of GitHub (HTTP 422): the review has a comment on a line that is not in the diff. */
class Refused extends Error {}

/** Runs `gh api` with a JSON `body` on the standard input, or a `jq` filter. Returns the output as text. */
function gh(
  exec: Exec,
  method: string,
  path: string,
  { body, jq }: { body?: unknown; jq?: string } = {},
): string {
  const args = ['api', ...(method === 'GET' ? [] : ['-X', method]), path]
  if (jq) args.push('--jq', jq)
  if (body !== undefined) args.push('--input', '-')
  const r = exec('gh', args, body === undefined ? undefined : JSON.stringify(body))
  if (!r) throw new Error('gh is not installed. Run `polish review` with --out instead of --post.')
  if (r.code !== 0) throw ghError(r, `gh api ${method} ${path}`)
  return r.stdout.trim()
}

/** The error of a failed `gh api` call: the message of GitHub, else the error text of gh. */
function ghError(r: { stdout: string; stderr: string }, call: string): Error {
  let message = r.stderr.trim()
  try {
    message = (JSON.parse(r.stdout) as { message?: string }).message ?? message
  } catch {
    // The output is not JSON: keep the error text of gh.
  }
  return /HTTP 422/.test(r.stderr) ? new Refused(message) : new Error(`${call} failed: ${message}`)
}

/** Runs `gh api` and parses the JSON answer. */
function api(exec: Exec, method: string, path: string, body?: unknown): unknown {
  const out = gh(exec, method, path, { body })
  return out ? JSON.parse(out) : undefined
}

export interface PostInput {
  record: RoundRecord
  lines: PlanContext['lines']
  repo: string
  pr: number
  exec: Exec
  out(line: string): void
  /** The installation token of the GitHub App. Absent: the review posts as the user of gh. */
  token?: string
}

/**
 * Finds the inline comments that GitHub refuses: each one goes in a pending review of its own,
 * which is deleted at once. A pending review of the user on the pull request makes each one fail.
 */
function refusedComments(exec: Exec, base: string, plan: Plan, findings: number[]): number[] {
  return plan.review.comments.flatMap((c, n) => {
    try {
      const probe = { commit_id: plan.review.commit_id, body: 'probe', comments: [c] }
      const { id } = api(exec, 'POST', `${base}/reviews`, probe) as { id: number }
      api(exec, 'DELETE', `${base}/reviews/${id}`)
      return []
    } catch (e) {
      if (e instanceof Refused) return [findings[n]!]
      throw e
    }
  })
}

/** Creates the review. On a 422, moves the refused comments to the body, then all of them, then fails. */
function createReview(input: PostInput, base: string) {
  const ctx: PlanContext = { repo: input.repo, lines: input.lines, byUser: !input.token }
  const plan = buildPlan(input.record, ctx)
  try {
    return { plan, review: api(input.exec, 'POST', `${base}/reviews`, plan.review) as Review }
  } catch (e) {
    if (!(e instanceof Refused) || !plan.review.comments.length) throw refusal(e)
  }
  const findings = inlineFindings(input.record, ctx)
  const refused = refusedComments(input.exec, base, plan, findings)
  const tries =
    refused.length && refused.length < findings.length
      ? [new Set(refused), new Set(findings)]
      : [new Set(findings)]
  return createBodyOnly(input, base, ctx, tries)
}

/** Creates the review with the findings of each try in the body only, until GitHub takes one. */
function createBodyOnly(input: PostInput, base: string, ctx: PlanContext, tries: Set<number>[]) {
  for (const bodyOnly of tries) {
    const next = buildPlan(input.record, { ...ctx, bodyOnly })
    try {
      const review = api(input.exec, 'POST', `${base}/reviews`, next.review) as Review
      input.out(refusedLine(input.record, bodyOnly))
      return { plan: next, review }
    } catch (e) {
      if (!(e instanceof Refused) || bodyOnly === tries.at(-1)) throw refusal(e)
    }
  }
  throw new Error('GitHub refused the review.')
}

function refusedLine(record: RoundRecord, bodyOnly: Set<number>): string {
  const where = [...bodyOnly].map(i => `${record.findings[i]!.file}:${record.findings[i]!.line}`)
  const one = bodyOnly.size === 1
  return `GitHub refused ${bodyOnly.size} inline comment${one ? '' : 's'}: ${where.join(', ')}. ${one ? 'It is' : 'They are'} in the body only.`
}

const refusal = (e: unknown) =>
  e instanceof Refused ? new Error(`GitHub refused the review: ${e.message}`) : e

interface Review {
  id: number
  html_url: string
}

/** The node id of the review thread of each review comment, by the database id of its first comment. */
function threads(exec: Exec, repo: string, pr: number): Map<number, string> {
  const [owner, name] = repo.split('/')
  // shortcut: the last 100 threads only. A round adds its threads last, so they are in it.
  const query = `query($owner: String!, $name: String!, $pr: Int!) {
  repository(owner: $owner, name: $name) { pullRequest(number: $pr) {
    reviewThreads(last: 100) { nodes { id comments(first: 1) { nodes { databaseId } } } } } } }`
  const r = api(exec, 'POST', 'graphql', { query, variables: { owner, name, pr } }) as {
    data: {
      repository: {
        pullRequest: {
          reviewThreads: { nodes: { id: string; comments: { nodes: { databaseId: number }[] } }[] }
        }
      }
    }
  }
  const nodes = r.data.repository.pullRequest.reviewThreads.nodes
  return new Map(nodes.map(t => [t.comments.nodes[0]?.databaseId ?? 0, t.id]))
}

/**
 * Posts the review, a reply to each inline comment, and resolves the thread of each finding that
 * is fixed or accepted. Prints the review URL when the review exists. Returns the URL.
 *
 * @throws UsageError when the record head is not the head of the pull request.
 */
export function postReview(given: PostInput): string {
  const { token } = given
  // Each gh call, also the resolve of a thread, posts as the app when there is a token.
  const exec: Exec = token
    ? (cmd, args, stdin) => given.exec(cmd, args, stdin, { GH_TOKEN: token })
    : given.exec
  const input = { ...given, exec }
  const { repo, pr, record } = input
  const base = `repos/${repo}/pulls/${pr}`
  const sha = gh(exec, 'GET', base, { jq: '.head.sha' })
  if (sha !== record.head)
    throw new UsageError(
      `"head" ${record.head} is not the head of pull request ${pr} (${sha}). Push, then write the record again.`,
    )
  const { plan, review } = createReview(input, base)
  input.out(`Review: ${review.html_url}`)
  // shortcut: 100 comments only; a round has 20 rows or fewer, so its inline comments fit.
  const comments = (
    api(exec, 'GET', `${base}/reviews/${review.id}/comments?per_page=100`) as { id: number }[]
  )
    .map(c => c.id)
    .sort((a, b) => a - b)
  for (const reply of plan.replies) {
    const id = comments[reply.comment]
    if (id !== undefined) api(exec, 'POST', `${base}/comments/${id}/replies`, { body: reply.body })
  }
  const toResolve = plan.replies.filter(r => r.resolve).map(r => comments[r.comment])
  if (toResolve.length) {
    const byComment = threads(exec, repo, pr)
    const mutation =
      'mutation($id: ID!) { resolveReviewThread(input: {threadId: $id}) { thread { id } } }'
    for (const c of toResolve) {
      const id = c === undefined ? undefined : byComment.get(c)
      if (id) api(exec, 'POST', 'graphql', { query: mutation, variables: { id } })
    }
  }
  return review.html_url
}
