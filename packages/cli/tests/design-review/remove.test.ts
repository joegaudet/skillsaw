import { readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { describe, expect, it } from 'vitest'
import { publishRecord, removeStep, setStatus } from '../../src/design-review/actions'
import { checkReview } from '../../src/design-review/check'
import { inboundErrors } from '../../src/design-review/links'
import { newReview } from '../../src/design-review/new'
import { readReview, writeReview } from '../../src/design-review/review'
import { checkReviews } from '../../src/prd/check-review'
import { parse } from '../../src/core/html'
import { makeRepo, plan } from './helpers'

/** A review of DEC-1 and the shelf screen. */
function drafted() {
  const root = makeRepo()
  const { op, prd } = plan(root)
  const page = newReview(root, {
    slug: 'shelf',
    title: 'Hold shelf choices',
    owner: 'Sam',
    date: '2026-12-02',
    fromPrd: 'docs/prd/2026-12-01-shelf',
    decisions: ['DEC-1'],
    fromOnePager: 'docs/one-pagers/2026-12-01-shelf',
  })
  return { root, op, prd, dir: dirname(page) }
}

const prdErrors = (root: string, prd: string) =>
  checkReviews(parse(readFileSync(prd, 'utf8')), prd, root, 'draft')

describe('review remove-step', () => {
  it('removes a decision step, its In review line and the PRD link', () => {
    const { root, prd, dir } = drafted()
    removeStep(root, dir, 'dec-1')
    const review = readReview(dir)
    expect(review.steps.map(s => s.id)).toEqual(['screen-shelf'])
    expect(review.links).toEqual({ onePager: 'docs/one-pagers/2026-12-01-shelf' })
    expect(review.changelog.at(-1)!.change).toBe('Removed the step dec-1.')
    expect(readFileSync(prd, 'utf8')).not.toContain('class="review"')
    expect(prdErrors(root, prd)).toEqual([])
    expect(checkReview(root, dir).errors.filter(e => e.includes('links.'))).toEqual([])
  })

  it('removes a screen step and the review cell link of the one-pager', () => {
    const { root, op, dir } = drafted()
    removeStep(root, dir, 'screen-shelf')
    expect(readReview(dir).links).toEqual({ prd: 'docs/prd/2026-12-01-shelf' })
    expect(readFileSync(op, 'utf8')).toContain('<dd data-meta="review">None</dd>')
    expect(inboundErrors(root, op, 'onePager').errors).toEqual([])
  })

  it('refuses a step that is not there, and a review that is not a draft', () => {
    const { root, dir } = drafted()
    expect(() => removeStep(root, dir, 'nope')).toThrow(/no step nope/)
    setStatus(root, dir, 'open')
    expect(() => removeStep(root, dir, 'dec-1')).toThrow(/draft/)
  })
})

describe('prd check of a stale In review line', () => {
  it('finds a card that links a review with no step for the card', () => {
    const { root, prd, dir } = drafted()
    const review = readReview(dir)
    review.steps = review.steps.filter(s => s.id !== 'dec-1')
    writeReview(dir, review)
    expect(prdErrors(root, prd)).toEqual([
      expect.stringMatching(/DEC-1 .*no step for DEC-1.*review remove-step/),
    ])
  })
})

describe('review publish-record', () => {
  it('writes the link, the date and a changelog row, and refuses a link that is not https', () => {
    const { root, dir } = drafted()
    publishRecord(root, dir, 'https://claude.ai/code/artifact/x', '2026-12-03')
    const review = readReview(dir)
    expect(review.published).toEqual({
      url: 'https://claude.ai/code/artifact/x',
      date: '2026-12-03',
    })
    expect(review.changelog.at(-1)!.change).toBe(
      'Published on claude.ai: https://claude.ai/code/artifact/x.',
    )
    expect(readFileSync(`${dir}/index.html`, 'utf8')).toContain('data-meta="published"')
    expect(() => publishRecord(root, dir, 'javascript:alert(1)', '2026-12-03')).toThrow(/https/)
  })
})
