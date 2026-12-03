import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { UsageError } from '../../src/core/command'
import { polishCommand } from '../../src/commands/polish'
import type { Exec } from '../../src/polish/exec'
import { DIFF, HEAD, fakeExec, record, type Call } from './helpers'

function repo(data: unknown = record()) {
  const root = mkdtempSync(join(tmpdir(), 'polish-cmd-'))
  writeFileSync(join(root, 'round.json'), JSON.stringify(data))
  return root
}

/** gh and git of a repo with a GitHub remote, a pull request 7 with DIFF, and a review that posts. */
const remote = (over: (c: Call) => ReturnType<Parameters<typeof fakeExec>[0]> = () => undefined) =>
  fakeExec(c => {
    const o = over(c)
    if (o) return o
    if (c.cmd === 'git' && c.args.includes('get-url'))
      return { stdout: 'git@github.com:acme/widget.git\n' }
    if (c.cmd === 'git' && c.args.includes('diff')) return { stdout: DIFF }
    if (c.args[0] === 'pr' && c.args[1] === 'diff') return { stdout: DIFF }
    if (c.args.includes('.head.sha')) return { stdout: HEAD }
    if (c.args.includes('repos/acme/widget/pulls/7/reviews'))
      return { stdout: '{"id":900,"html_url":"https://github.com/acme/widget/pull/7#r900"}' }
    if (c.args.some(a => a.includes('/reviews/900/comments')))
      return { stdout: '[{"id":11},{"id":12}]' }
    if (c.args.includes('graphql'))
      return {
        stdout: '{"data":{"repository":{"pullRequest":{"reviewThreads":{"nodes":[]}}}}}',
      }
    return undefined
  })

async function run(argv: string[], exec: Exec, root = repo()) {
  const out: string[] = []
  const err: string[] = []
  const io = { cwd: root, out: (l: string) => out.push(l), err: (l: string) => err.push(l) }
  const code = await polishCommand(exec).run(argv, io)
  return { code, out: out.join('\n'), err: err.join('\n'), root }
}

describe('polish review', () => {
  it('prints the plan of the review with no --post, from the diff of the pull request', async () => {
    const g = remote()
    const r = await run(['review', '--record', 'round.json', '--pr', '7'], g.exec)
    expect(r.code).toBe(0)
    const plan = JSON.parse(r.out)
    expect(plan.review).toMatchObject({ commit_id: HEAD, event: 'COMMENT' })
    expect(plan.review.comments).toHaveLength(2)
    expect(plan.replies).toHaveLength(2)
    expect(plan.review.body).toContain('https://github.com/acme/widget/commit/3f9c2ab')
    expect(g.calls.find(c => c.args[1] === 'diff')!.args).toEqual([
      'pr',
      'diff',
      '7',
      '--repo',
      'acme/widget',
      '--color=never',
    ])
    expect(g.calls.some(c => c.args.includes('-X'))).toBe(false)
  })

  it('writes the plan to --out, and makes its folder', async () => {
    const r = await run(
      ['review', '--record', 'round.json', '--pr', '7', '--out', '.skillsaw/polish/b/round-2.json'],
      remote().exec,
    )
    expect(r.code).toBe(0)
    const path = join(r.root, '.skillsaw/polish/b/round-2.json')
    expect(JSON.parse(readFileSync(path, 'utf8')).review.comments).toHaveLength(2)
    expect(r.out).toBe('Plan: .skillsaw/polish/b/round-2.json')
  })

  it('uses the diff of --base when there is no pull request, with no links when the repo is not known', async () => {
    const g = remote(c =>
      c.cmd === 'git' && c.args.includes('get-url')
        ? { code: 2 }
        : c.cmd === 'gh'
          ? { code: 1 }
          : undefined,
    )
    const r = await run(['review', '--record', 'round.json', '--base', 'main'], g.exec)
    expect(r.code).toBe(0)
    expect(g.calls.find(c => c.args.includes('diff'))!.args).toEqual([
      '-C',
      r.root,
      '-c',
      'core.quotePath=false',
      'diff',
      '--no-color',
      '--no-ext-diff',
      `main...${HEAD}`,
    ])
    const plan = JSON.parse(r.out)
    expect(plan.review.comments).toHaveLength(2)
    expect(plan.review.body).not.toContain('https://')
  })

  it('posts the review with --post and prints its URL', async () => {
    const g = remote()
    const r = await run(['review', '--record', 'round.json', '--pr', '7', '--post'], g.exec)
    expect(r.code).toBe(0)
    expect(r.out).toContain('Review: https://github.com/acme/widget/pull/7#r900')
    expect(g.calls.filter(c => c.args.some(a => a.endsWith('/replies')))).toHaveLength(2)
  })

  it('exits 1 with the message when GitHub fails', async () => {
    const g = remote(c =>
      c.args.includes('repos/acme/widget/pulls/7/reviews')
        ? { code: 1, stdout: '{"message":"Bad credentials"}', stderr: 'gh: (HTTP 401)' }
        : undefined,
    )
    const r = await run(['review', '--record', 'round.json', '--pr', '7', '--post'], g.exec)
    expect(r.code).toBe(1)
    expect(r.err).toMatch(/^error: .*Bad credentials/)
  })

  it('gives a usage error for missing or wrong arguments', async () => {
    const usage = (argv: string[], exec: Exec = remote().exec) => run(argv, exec)
    await expect(usage(['review', '--pr', '7'])).rejects.toThrow(/--record is necessary/)
    await expect(usage(['review', '--record', 'round.json'])).rejects.toThrow(
      /needs --pr NUMBER or --base REF/,
    )
    await expect(usage(['review', '--record', 'round.json', '--pr', 'x'])).rejects.toThrow(
      /--pr must be a pull request number/,
    )
    await expect(
      usage(['review', '--record', 'round.json', '--base', 'main', '--post']),
    ).rejects.toThrow(/--post needs --pr/)
    await expect(usage(['nope'])).rejects.toThrow(UsageError)
    const noRepo = remote(c =>
      c.args.includes('get-url') || c.args[0] === 'repo' ? { code: 1 } : undefined,
    )
    await expect(
      usage(['review', '--record', 'round.json', '--pr', '7', '--post'], noRepo.exec),
    ).rejects.toThrow(/cannot find the GitHub repo: give --repo OWNER\/NAME/)
    const noDiff = remote(c =>
      c.args[1] === 'diff' ? { code: 1, stderr: 'no pull requests found' } : undefined,
    )
    await expect(
      usage(['review', '--record', 'round.json', '--pr', '7'], noDiff.exec),
    ).rejects.toThrow(/cannot get the diff: no pull requests found/)
  })

  it('refuses a bad record with one message', async () => {
    const root = repo({ ...record(), level: 'max' })
    await expect(
      run(['review', '--record', 'round.json', '--pr', '7'], remote().exec, root),
    ).rejects.toThrow(/round\.json: "level" must be one of low, medium, high/)
    expect(existsSync(join(root, 'plan.json'))).toBe(false)
  })
})
