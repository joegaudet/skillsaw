import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pageRow } from '../../src/core/index-page'
import { buildReview, pageData } from '../../src/design-review/build'
import { readReview, reviewFolder, stepHash } from '../../src/design-review/review'
import { makeRepo, sample, writeSample } from './helpers'

describe('review build', () => {
  it('writes the page with the header contract, the data and the stage copies', () => {
    const root = makeRepo()
    const dir = writeSample(root)
    const page = buildReview(root, dir)
    const text = readFileSync(page, 'utf8')
    const row = pageRow(page, '2026-12-02-shelf')
    expect(row).toMatchObject({
      title: 'Hold shelf',
      state: 'draft',
      status: 'Draft',
      author: 'Sam Rivera',
    })
    expect(row.summary).toBe('Choose the layout of the hold shelf.')
    expect(row.change).toBe('Drafted.')
    expect(text).toContain('<table class="interview">')
    expect(readFileSync(join(dir, 'stages/shelf-proposed.html'), 'utf8')).toContain('<p>B</p>')
    const data = pageData(text)
    expect(data.review.steps[0]!.variants[1]!.stage!.src).toBe(
      'stages/shelf-proposed.html#view=grid',
    )
    expect(data.active).toEqual(['shelf', 'words'])
    expect(existsSync(join(root, 'docs/design-reviews/index.html'))).toBe(true)
  })

  it('gives the same bytes for a second build, and escapes the text of the review', () => {
    const root = makeRepo()
    const dir = writeSample(root, sample({ title: 'A <b> & "c"' }))
    const first = readFileSync(buildReview(root, dir), 'utf8')
    expect(first).toContain('<h1>A &lt;b&gt; &amp; &quot;c&quot;</h1>')
    expect(first).not.toContain('<b> &')
    expect(readFileSync(buildReview(root, dir), 'utf8')).toBe(first)
  })

  it('writes the repo links as plain paths when review.json has no repoUrl', () => {
    const root = makeRepo()
    const r = sample({ links: { prd: 'docs/prd/2026-12-01-shelf' } })
    r.steps[0]!.evidence = [{ ref: 'DEC-1', href: '../../prd/2026-12-01-shelf/index.html#DEC-1' }]
    const text = readFileSync(buildReview(root, writeSample(root, r)), 'utf8')
    expect(text).toContain('<dd data-meta="prd"><code>docs/prd/2026-12-01-shelf</code></dd>')
    expect(pageData(text).review.steps[0]!.evidence).toEqual([
      { ref: 'DEC-1', path: 'docs/prd/2026-12-01-shelf/index.html#DEC-1' },
    ])
  })

  it('resolves the repo links against repoUrl, and shows the published link', () => {
    const root = makeRepo()
    const repoUrl = 'https://github.com/o/r/blob/main/'
    const r = sample({
      repoUrl,
      links: { prd: 'docs/prd/2026-12-01-shelf' },
      published: { url: 'https://claude.ai/code/artifact/x', date: '2026-12-03' },
    })
    r.steps[0]!.evidence = [
      { ref: 'DEC-1', href: '../../prd/2026-12-01-shelf/index.html#DEC-1' },
      { ref: 'Spec', href: 'https://example.com/spec' },
    ]
    const text = readFileSync(buildReview(root, writeSample(root, r)), 'utf8')
    expect(text).toContain(
      `<dd data-meta="prd"><a href="${repoUrl}docs/prd/2026-12-01-shelf/index.html">2026-12-01-shelf</a></dd>`,
    )
    expect(text).toContain(
      '<dd data-meta="published"><a href="https://claude.ai/code/artifact/x">https://claude.ai/code/artifact/x</a> (2026-12-03)</dd>',
    )
    expect(pageData(text).review.steps[0]!.evidence).toEqual([
      { ref: 'DEC-1', href: `${repoUrl}docs/prd/2026-12-01-shelf/index.html#DEC-1` },
      { ref: 'Spec', href: 'https://example.com/spec' },
    ])
  })

  it('puts responses.json into the page when it is there', () => {
    const root = makeRepo()
    const dir = writeSample(root)
    const records = [{ reviewer: 'Ana', role: 'design', round: 1, answers: {}, updated: 'x' }]
    writeFileSync(join(dir, 'responses.json'), JSON.stringify({ records }))
    expect(pageData(readFileSync(buildReview(root, dir), 'utf8')).responses).toEqual(records)
  })

  it('finds the folder from the folder, the page or review.json, and refuses other paths', () => {
    const root = makeRepo()
    const dir = writeSample(root)
    for (const p of [dir, join(dir, 'index.html'), join(dir, 'review.json')]) {
      expect(reviewFolder(root, p)).toBe(dir)
    }
    expect(() => reviewFolder(root, 'src')).toThrow(/no review.json/)
    writeFileSync(join(dir, 'review.json'), '{ not json')
    expect(() => readReview(dir)).toThrow(/not valid JSON/)
  })

  it('gives a step a hash that changes with its content only', () => {
    const [a] = sample().steps
    expect(stepHash(a!)).toBe(stepHash(JSON.parse(JSON.stringify(a))))
    expect(stepHash({ ...a!, title: 'Other' })).not.toBe(stepHash(a!))
  })
})
