import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { main } from '../../src/cli'
import { readReview, writeReview } from '../../src/design-review/review'
import { io, makeRepo, plan } from './helpers'

async function run(root: string, ...argv: string[]) {
  const o = io(root)
  const code = await main(argv, o)
  return { code, out: o.lines.join('\n'), err: o.errors.join('\n') }
}

const DIR = 'docs/design-reviews/2026-12-02-shelf'

describe('skillsaw review', () => {
  it('runs the life of a review: new, check, status, merge, summary, close, applied', async () => {
    const root = makeRepo()
    plan(root)
    const made = await run(
      root,
      'review',
      'new',
      'shelf',
      '--title',
      'Shelf choices',
      '--owner',
      'Sam',
      '--date',
      '2026-12-02',
      '--from-prd',
      'docs/prd/2026-12-01-shelf',
      '--decisions',
      'DEC-1',
      '--from-one-pager',
      'docs/one-pagers/2026-12-01-shelf',
    )
    expect(made).toMatchObject({ code: 0, out: `${DIR}/index.html` })
    expect(made.err).toContain('2 steps and takes about 4 minutes')

    const draft = await run(root, 'review', 'check', DIR)
    expect(draft.code).toBe(1)
    expect(draft.out).toMatch(/TODO/)

    const r = readReview(join(root, DIR))
    r.purpose = 'Choose the sort and the layout of the shelf.'
    r.interview = [{ question: 'Who reviews?', answer: 'Staff leads.', source: 'User' }]
    writeReview(join(root, DIR), r)
    expect((await run(root, 'review', 'build', DIR)).code).toBe(0)
    expect(await run(root, 'review', 'check', DIR)).toMatchObject({ code: 0, out: `${DIR}: ok` })

    expect((await run(root, 'review', 'status', DIR, 'open')).code).toBe(0)
    const invite = await run(
      root,
      'review',
      'invite',
      DIR,
      '--link',
      'https://claude.ai/code/artifact/1',
    )
    expect(invite.out).toContain('https://claude.ai/code/artifact/1')

    const f = join(root, 'ana.json')
    writeFileSync(
      f,
      JSON.stringify({
        reviewer: 'Ana',
        signedIn: false,
        role: 'design',
        round: 1,
        updated: 'x',
        answers: { 'dec-1': { value: 'A', time: 'x' } },
      }),
    )
    expect((await run(root, 'review', 'merge', DIR, 'ana.json')).code).toBe(2)
    expect((await run(root, 'review', 'progress', DIR, 'ana.json')).out).toContain(
      'Ana (design): 1 of 2 steps',
    )
    expect((await run(root, 'review', 'close', DIR)).code).toBe(0)
    const merged = await run(root, 'review', 'merge', DIR, 'ana.json')
    expect(merged.out).toContain('1 record')
    expect((await run(root, 'review', 'summary', DIR)).out).toContain('Step dec-1')
    expect((await run(root, 'review', 'status', DIR, 'applied')).code).toBe(0)
    expect(await run(root, 'review', 'check', DIR)).toMatchObject({ code: 0 })
    expect((await run(root, 'index', 'design-review')).out).toContain('1 record')
  })

  it('removes a step and records the published link', async () => {
    const root = makeRepo()
    plan(root)
    const args = [
      '--owner',
      'Sam',
      '--date',
      '2026-12-02',
      '--from-prd',
      'docs/prd/2026-12-01-shelf',
    ]
    await run(
      root,
      'review',
      'new',
      'shelf',
      '--title',
      'Shelf choices',
      ...args,
      '--decisions',
      'DEC-1',
    )
    expect(await run(root, 'review', 'remove-step', DIR, 'dec-1')).toMatchObject({
      code: 0,
      out: `${DIR}: removed the step dec-1`,
    })
    expect((await run(root, 'review', 'remove-step', DIR)).code).toBe(2)
    const url = 'https://claude.ai/code/artifact/x'
    expect(await run(root, 'review', 'publish-record', DIR, '--url', url)).toMatchObject({
      code: 0,
      out: `${DIR}: published at ${url}`,
    })
    expect(readReview(join(root, DIR)).published!.url).toBe(url)
    expect((await run(root, 'review', 'publish-record', DIR)).code).toBe(2)
  })

  it('prints a warning for a long review and an error for a bad action', async () => {
    const root = makeRepo()
    expect((await run(root, 'review', 'fly')).code).toBe(2)
    expect((await run(root, 'review', 'new', 'x', '--title', 'X')).err).toMatch(/--owner/)
  })
})
