import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { newReview } from '../../src/design-review/new'
import { readReview } from '../../src/design-review/review'
import { inboundErrors, outboundErrors } from '../../src/design-review/links'
import { makeRepo, plan } from './helpers'

describe('review new', () => {
  it('drafts a step from a decision card and from a screen with two mock-ups, and links the pages back', () => {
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
    const dir = dirname(page)
    const review = readReview(dir)
    expect(review.links).toEqual({
      prd: 'docs/prd/2026-12-01-shelf',
      onePager: 'docs/one-pagers/2026-12-01-shelf',
    })
    const [dec, screen] = review.steps
    expect(dec).toMatchObject({
      id: 'dec-1',
      type: 'compare',
      section: 'Decisions',
      title: 'How do we sort the shelf?',
      source: { prd: 'DEC-1' },
    })
    expect(dec!.variants.map(v => [v.key, v.label])).toEqual([
      ['A', 'Shelf by date'],
      ['B', 'Do nothing: one list'],
      ['C', 'Shelf by name'],
    ])
    expect(dec!.reason).not.toMatch(/recommend/i)
    expect(dec!.variants[0]!.stage!.text).toBe('Shelf by date\n\nCost: 1 day')
    expect(dec!.evidence![0]).toEqual({
      ref: 'DEC-1',
      href: '../../prd/2026-12-01-shelf/index.html#DEC-1',
    })
    expect(screen).toMatchObject({
      id: 'screen-shelf',
      title: 'The shelf',
      reason: 'Two layouts of the shelf.',
    })
    expect(screen!.variants.map(v => v.stage!.src)).toEqual([
      '../../one-pagers/2026-12-01-shelf/ui/list.html#view=all',
      '../../one-pagers/2026-12-01-shelf/ui/grid.html',
    ])
    expect(readFileSync(prd, 'utf8')).toMatch(
      /<p class="review" data-state="in-review">In review: <a href="..\/..\/design-reviews\/2026-12-02-shelf\/index.html">Hold shelf choices<\/a>.<\/p>\s*<\/article>/,
    )
    expect(readFileSync(op, 'utf8')).toContain(
      '<dd data-meta="review"><a href="../../design-reviews/2026-12-02-shelf/index.html">',
    )
    expect(outboundErrors(root, dir)).toEqual([])
    expect(inboundErrors(root, prd, 'prd').errors).toEqual([])
    expect(inboundErrors(root, op, 'onePager').errors).toEqual([])
    expect(readFileSync(join(dir, 'stages/screen-shelf-b.html'), 'utf8')).toContain('The grid')
  })

  it('drafts a screen title with no delivery label, and a variant label with no key prefix', () => {
    const root = makeRepo()
    const { op } = plan(root)
    writeFileSync(
      op,
      readFileSync(op, 'utf8')
        .replace('The shelf</button>', 'The shelf<span class="pr">Step 4</span></button>')
        .replace('title="List"', 'title="A: List first"')
        .replace('title="Grid"', 'title="B:Grid"'),
    )
    const page = newReview(root, {
      slug: 'shelf',
      title: 'Hold shelf choices',
      owner: 'Sam',
      date: '2026-12-02',
      fromOnePager: 'docs/one-pagers/2026-12-01-shelf',
    })
    const [screen] = readReview(dirname(page)).steps
    expect(screen!.title).toBe('The shelf')
    expect(screen!.variants.map(v => v.label)).toEqual(['List first', 'Grid'])
  })

  it('refuses a title that is not a short name', () => {
    const root = makeRepo()
    const base = { slug: 'x', owner: 'S', date: '2026-12-02' }
    expect(() => newReview(root, { ...base, title: 'Shelf' })).toThrow(/two to six words/)
    expect(() => newReview(root, { ...base, title: 'Shelf: the sort and the layout' })).toThrow(
      /colon and no dash/,
    )
    expect(() => newReview(root, { ...base, title: 'Shelf - sort order' })).toThrow(
      /colon and no dash/,
    )
    expect(() => newReview(root, { ...base, title: 'One two three four five six seven' })).toThrow(
      /two to six words/,
    )
  })

  it('refuses a decision card that is not there, and writes nothing', () => {
    const root = makeRepo()
    plan(root)
    expect(() =>
      newReview(root, {
        slug: 'x',
        title: 'Shelf review',
        owner: 'S',
        date: '2026-12-02',
        fromPrd: 'docs/prd/2026-12-01-shelf',
        decisions: ['DEC-9'],
      }),
    ).toThrow(/no decision card DEC-9/)
    expect(() => readReview(join(root, 'docs/design-reviews/2026-12-02-x'))).toThrow()
  })

  it('makes an empty draft with a TODO purpose and refuses a bad slug or a second page', () => {
    const root = makeRepo()
    const page = newReview(root, {
      slug: 'empty',
      title: 'Empty review',
      owner: 'S',
      date: '2026-12-02',
    })
    expect(readReview(dirname(page))).toMatchObject({
      status: 'draft',
      steps: [],
      purpose: expect.stringMatching(/^TODO:/),
    })
    expect(() =>
      newReview(root, { slug: 'empty', title: 'Empty review', owner: 'S', date: '2026-12-02' }),
    ).toThrow(/there already/)
    expect(() =>
      newReview(root, { slug: 'Bad Slug', title: 'Empty review', owner: 'S', date: '2026-12-02' }),
    ).toThrow(/slug/)
  })

  it('finds a review that names a PRD that does not link it', () => {
    const root = makeRepo()
    const { prd } = plan(root)
    newReview(root, {
      slug: 'shelf',
      title: 'Shelf review',
      owner: 'S',
      date: '2026-12-02',
      fromPrd: 'docs/prd/2026-12-01-shelf',
      decisions: ['DEC-1'],
    })
    writeFileSync(prd, readFileSync(prd, 'utf8').replace(/<p class="review"[\s\S]*?<\/p>/, ''))
    expect(inboundErrors(root, prd, 'prd').errors[0]).toMatch(
      /names this PRD, but the page does not link it/,
    )
  })
})
