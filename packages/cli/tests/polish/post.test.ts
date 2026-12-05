import { describe, expect, it } from 'vitest'
import { UsageError } from '../../src/core/command'
import { diffLines } from '../../src/polish/diff'
import { githubRepo } from '../../src/core/tracker'
import { postReview, resolveRepo } from '../../src/polish/post'
import type { RoundRecord } from '../../src/polish/record'
import { DIFF, HEAD, fakeExec, record, type Call } from './helpers'

const API = 'repos/acme/widget/pulls/7'
const endpoint = (c: Call) => c.args.find(a => a.startsWith('repos/') || a === 'graphql')
const is = (c: Call, method: string, path: string) =>
  c.cmd === 'gh' &&
  endpoint(c) === path &&
  (c.args.includes('-X') ? c.args[c.args.indexOf('-X') + 1] : 'GET') === method

/** A fake GitHub: the PR head is HEAD, the review gets id 900, its comments get ids 11 and 12. */
function github(over: (c: Call) => ReturnType<Parameters<typeof fakeExec>[0]> = () => undefined) {
  return fakeExec(c => {
    const o = over(c)
    if (o) return o
    if (is(c, 'GET', API)) return { stdout: `${HEAD}\n` }
    if (is(c, 'POST', `${API}/reviews`))
      return {
        stdout: JSON.stringify({
          id: 900,
          html_url: 'https://github.com/acme/widget/pull/7#pullrequestreview-900',
        }),
      }
    if (is(c, 'GET', `${API}/reviews/900/comments?per_page=100`))
      return { stdout: JSON.stringify([{ id: 12 }, { id: 11 }]) }
    if (c.args.includes('graphql') && JSON.stringify(c.input).includes('reviewThreads'))
      return {
        stdout: JSON.stringify({
          data: {
            repository: {
              pullRequest: {
                reviewThreads: {
                  nodes: [
                    { id: 'T11', comments: { nodes: [{ databaseId: 11 }] } },
                    { id: 'T12', comments: { nodes: [{ databaseId: 12 }] } },
                  ],
                },
              },
            },
          },
        }),
      }
    return undefined
  })
}

const rec = () => record() as RoundRecord
const post = (exec: ReturnType<typeof github>['exec'], r = rec(), token?: string) => {
  const out: string[] = []
  const url = postReview({
    ...(token ? { token } : {}),
    record: r,
    lines: diffLines(DIFF),
    repo: 'acme/widget',
    pr: 7,
    exec,
    out: l => out.push(l),
  })
  return { url, out }
}

describe('postReview', () => {
  it('posts one COMMENT review with the inline comments, on the head commit', () => {
    const g = github()
    const { url, out } = post(g.exec)
    expect(url).toBe('https://github.com/acme/widget/pull/7#pullrequestreview-900')
    expect(out).toContain(`Review: ${url}`)
    const create = g.calls.filter(c => is(c, 'POST', `${API}/reviews`))
    expect(create).toHaveLength(1)
    expect(create[0]!.args).toEqual(['api', '-X', 'POST', `${API}/reviews`, '--input', '-'])
    expect(create[0]!.input).toMatchObject({ commit_id: HEAD, event: 'COMMENT' })
    expect((create[0]!.input as { comments: unknown[] }).comments).toHaveLength(2)
  })

  it('replies to each comment in the order of creation, with the state and the remediation', () => {
    const g = github()
    post(g.exec, rec(), 'ghs_x')
    const replies = g.calls.filter(c => c.args.some(a => a.endsWith('/replies')))
    expect(replies.map(endpoint)).toEqual([
      `${API}/comments/11/replies`,
      `${API}/comments/12/replies`,
    ])
    expect((replies[0]!.input as { body: string }).body).toMatch(
      /^\*\*State\*\* ✅ Fixed in .*\n\n\*\*Remediation\*\* `finish\(\)` now sets/,
    )
    expect((replies[1]!.input as { body: string }).body).toBe(
      '**State** 🤝 Accepted: each branch is one job state.',
    )
  })

  it('resolves no thread, so that each finding stays open and expanded on the pull request', () => {
    const r = rec()
    r.findings[1] = { ...r.findings[1]!, state: 'not-fixed' }
    const g = github()
    post(g.exec, r)
    expect(g.calls.some(c => c.args.includes('graphql'))).toBe(false)
  })

  it('refuses a record whose head is not the head of the pull request', () => {
    const g = github(c => (is(c, 'GET', API) ? { stdout: 'b'.repeat(40) } : undefined))
    expect(() => post(g.exec)).toThrow(UsageError)
    expect(() => post(g.exec)).toThrow(/"head" .* is not the head of pull request 7/)
    expect(g.calls.some(c => is(c, 'POST', `${API}/reviews`))).toBe(false)
  })

  it('moves a comment that GitHub refuses (422) to the body, and posts again', () => {
    const refused = (c: Call) => {
      const comments = (c.input as { comments?: { path: string }[] })?.comments ?? []
      return comments.some(x => x.path === 'src/jobs/queue.ts')
    }
    const g = github(c => {
      if (is(c, 'POST', `${API}/reviews`) && refused(c))
        return {
          code: 1,
          stdout: '{"message":"Unprocessable Entity","errors":["Line could not be resolved"]}',
          stderr: 'gh: Unprocessable Entity (HTTP 422)',
        }
      if (is(c, 'POST', `${API}/reviews`) && !(c.input as { event?: string }).event)
        return { stdout: JSON.stringify({ id: 901 }) }
      return undefined
    })
    const { out } = post(g.exec)
    // The probe of each comment is a pending review, deleted at once.
    expect(g.calls.filter(c => is(c, 'DELETE', `${API}/reviews/901`))).toHaveLength(1)
    const last = g.calls
      .filter(c => is(c, 'POST', `${API}/reviews`) && (c.input as { event?: string }).event)
      .at(-1)!
    const input = last.input as { comments: { path: string }[]; body: string }
    expect(input.comments.map(c => c.path)).toEqual(['src/jobs/retry.ts'])
    expect(input.body).toContain(
      '💬 1 finding is an inline comment on its line. Its reply has the remediation and the reason.',
    )
    expect(input.body).toMatch(/\[`src\/jobs\/queue\.ts:12`\]\([^)]+\) \| `CQ-CC`/)
    expect(out.join('\n')).toMatch(
      /GitHub refused 1 inline comment: src\/jobs\/queue.ts:12. It is in the body only./,
    )
  })

  it('posts the body only when GitHub refuses each try with comments, and fails when it refuses that too', () => {
    const no = {
      code: 1,
      stdout: '{"message":"Unprocessable Entity"}',
      stderr: 'gh: Unprocessable Entity (HTTP 422)',
    }
    const some = github(c =>
      is(c, 'POST', `${API}/reviews`) && (c.input as { comments: unknown[] }).comments.length
        ? no
        : undefined,
    )
    post(some.exec)
    const final = some.calls.filter(c => is(c, 'POST', `${API}/reviews`)).at(-1)!
    expect((final.input as { comments: unknown[] }).comments).toEqual([])

    const all = github(c => (is(c, 'POST', `${API}/reviews`) ? no : undefined))
    expect(() => post(all.exec)).toThrow(/GitHub refused the review: Unprocessable Entity/)
  })

  it('stops with the message of GitHub when a call fails for a different cause', () => {
    const g = github(c =>
      is(c, 'POST', `${API}/reviews`)
        ? {
            code: 1,
            stdout: '{"message":"Bad credentials"}',
            stderr: 'gh: Bad credentials (HTTP 401)',
          }
        : undefined,
    )
    expect(() => post(g.exec)).toThrow(/Bad credentials/)
  })
})

describe('postReview: the identity', () => {
  it('runs each gh call with the app token in GH_TOKEN, and adds no skillsaw line', () => {
    const g = github()
    post(g.exec, rec(), 'ghs_secret')
    expect(g.calls.length).toBe(5)
    expect(g.calls.every(c => c.env?.GH_TOKEN === 'ghs_secret')).toBe(true)
    const review = g.calls.find(c => is(c, 'POST', `${API}/reviews`))!.input as { body: string }
    expect(review.body).toMatch(/^<!-- skillsaw:polish \{"round":2\} -->\n\n### 🪚 Polish round/)
  })

  it('with no token, uses the gh of the user and starts each text with the skillsaw line', () => {
    const g = github()
    post(g.exec)
    expect(g.calls.some(c => c.env)).toBe(false)
    const texts = g.calls
      .filter(c => is(c, 'POST', `${API}/reviews`) || c.args.some(a => a.endsWith('/replies')))
      .flatMap(c => {
        const i = c.input as { body: string; comments?: { body: string }[] }
        return [i.body, ...(i.comments ?? []).map(x => x.body)]
      })
    expect(texts).toHaveLength(5)
    // The polish marker comes first in the body of the review; the skillsaw line follows it.
    const marker = /^<!-- skillsaw:polish \{"round":2\} -->\n\n/
    expect(texts[0]).toMatch(marker)
    for (const t of texts) expect(t.replace(marker, '')).toMatch(/^🪚 skillsaw review\n\n/)
  })
})

describe('githubRepo', () => {
  it('reads owner/name from the HTTPS, SSH and SSH alias forms of a GitHub remote', () => {
    expect(githubRepo('https://github.com/acme/widget.git')).toBe('acme/widget')
    expect(githubRepo('https://github.com/acme/widget')).toBe('acme/widget')
    expect(githubRepo('git@github.com:acme/widget.git')).toBe('acme/widget')
    expect(githubRepo('git@github.com-someone:acme/widget.git')).toBe('acme/widget')
    expect(githubRepo('ssh://git@github.com/acme/widget.js.git')).toBe('acme/widget.js')
    expect(githubRepo('ssh://git@ssh.github.com:443/acme/widget.git')).toBe('acme/widget')
    expect(githubRepo('git@gitlab.com:acme/widget.git')).toBeUndefined()
  })
})

describe('resolveRepo', () => {
  it('uses the origin remote, else gh repo view', () => {
    const remote = fakeExec(c =>
      c.cmd === 'git' ? { stdout: 'git@github.com-me:acme/widget.git\n' } : undefined,
    )
    expect(resolveRepo(remote.exec, '/repo')).toBe('acme/widget')
    expect(remote.calls[0]!.args).toEqual(['-C', '/repo', 'remote', 'get-url', 'origin'])

    const view = fakeExec(c => (c.cmd === 'git' ? { code: 2 } : { stdout: 'acme/gadget\n' }))
    expect(resolveRepo(view.exec, '/repo')).toBe('acme/gadget')
    expect(view.calls[1]!.args).toEqual([
      'repo',
      'view',
      '--json',
      'nameWithOwner',
      '--jq',
      '.nameWithOwner',
    ])

    expect(resolveRepo(fakeExec(() => ({ code: 1 })).exec, '/repo')).toBeUndefined()
  })
})
