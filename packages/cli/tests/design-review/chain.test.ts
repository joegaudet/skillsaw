import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { checkFile as checkOnePager } from '../../src/one-pager/one-pager'
import { checkFile as checkPrd } from '../../src/prd/check'
import { setStatus } from '../../src/design-review/actions'
import { mergeResponses } from '../../src/design-review/responses'
import { newReview } from '../../src/design-review/new'
import { readReview, writeReview } from '../../src/design-review/review'
import { buildReview } from '../../src/design-review/build'
import { makeRepo, plan } from './helpers'

const reviewErrors = (errors: string[]) =>
  errors.filter(e => /design review|p.review|review link/.test(e))

function setup() {
  const root = makeRepo()
  const { op, prd } = plan(root)
  const page = newReview(root, {
    slug: 'shelf',
    title: 'Shelf choices',
    owner: 'Sam',
    date: '2026-12-02',
    purpose: 'Choose.',
    fromPrd: 'docs/prd/2026-12-01-shelf',
    decisions: ['DEC-1'],
    fromOnePager: 'docs/one-pagers/2026-12-01-shelf',
  })
  const dir = dirname(page)
  const r = readReview(dir)
  r.interview = [{ question: 'Q', answer: 'A', source: 'User' }]
  writeReview(dir, r)
  buildReview(root, dir)
  return { root, op, prd, dir }
}

const setPrdStatus = (prd: string, status: string) =>
  writeFileSync(
    prd,
    readFileSync(prd, 'utf8').replace(
      /data-status="[a-z-]+"><span class="tag">[^<]*/,
      `data-status="${status}"><span class="tag">${status}`,
    ),
  )

describe('the design review in the planning chain', () => {
  it('lets a draft PRD link an open review, and refuses In review until the review is applied', () => {
    const { root, prd, dir } = setup()
    expect(reviewErrors(checkPrd(prd, root))).toEqual([])
    setPrdStatus(prd, 'in-review')
    expect(reviewErrors(checkPrd(prd, root)).join('\n')).toMatch(
      /the design review 2026-12-02-shelf is draft; a PRD with the status in-review needs it applied/,
    )
    setStatus(root, dir, 'open')
    setStatus(root, dir, 'closed')
    writeFileSync(
      join(root, 'a.json'),
      JSON.stringify({
        reviewer: 'Ana',
        role: 'design',
        round: 1,
        updated: 'x',
        answers: { 'dec-1': { value: 'A', time: 'x' } },
      }),
    )
    mergeResponses(root, dir, { files: ['a.json'] })
    setStatus(root, dir, 'applied')
    expect(reviewErrors(checkPrd(prd, root)).join('\n')).toMatch(/data-state="applied"/)
    writeFileSync(
      prd,
      readFileSync(prd, 'utf8').replace(
        'data-state="in-review">In review:',
        'data-state="applied">Reviewed in',
      ),
    )
    expect(reviewErrors(checkPrd(prd, root))).toEqual([])
  })

  it('finds a p.review link that points to no design review', () => {
    const { root, prd } = setup()
    writeFileSync(
      prd,
      readFileSync(prd, 'utf8').replaceAll(
        '../../design-reviews/2026-12-02-shelf/index.html',
        '../../nothing/index.html',
      ),
    )
    expect(reviewErrors(checkPrd(prd, root)).join('\n')).toMatch(
      /does not point to the index.html of a design review/,
    )
  })

  it('checks the review cell of a one-pager, and accepts a one-pager with no such cell', () => {
    const { root, op } = setup()
    expect(reviewErrors(checkOnePager(root, op))).toEqual([])
    writeFileSync(op, readFileSync(op, 'utf8').replace(/<div><dt>Design review<\/dt>.*<\/div>/, ''))
    expect(reviewErrors(checkOnePager(root, op)).join('\n')).toMatch(
      /names this one-pager, but the page does not link it/,
    )
  })
})
