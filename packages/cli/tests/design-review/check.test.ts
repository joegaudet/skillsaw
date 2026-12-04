import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildReview } from '../../src/design-review/build'
import { checkReview } from '../../src/design-review/check'
import type { Review, Step } from '../../src/design-review/core'
import { hashes } from '../../src/design-review/review'
import { makeRepo, sample, writeSample } from './helpers'

/** Writes the review, builds it, then checks it. */
function run(review: Review, build = true) {
  const root = makeRepo()
  const dir = writeSample(root, review)
  if (build) buildReview(root, dir)
  return { root, dir, ...checkReview(root, dir) }
}

const has = (errors: string[], part: string) => errors.some(e => e.includes(part))
const step0 = () => sample().steps[0]!

describe('review check', () => {
  it('passes a built sample', () => {
    const r = run(sample())
    expect(r.errors).toEqual([])
    expect(r.warnings).toEqual([])
  })

  it('finds text that is not STE in the fields that the agent writes, and skips the interview', () => {
    const review = sample({
      purpose: 'Choose the layout, not the colours.',
      interview: [{ question: 'Who reviews?', answer: 'Leads, not staff.', source: 'User' }],
    })
    review.steps[0]!.reason = 'Staff leverage the list each day.'
    const errors = run(review).errors
    expect(errors).toEqual([
      'review.json purpose: STE-CONTRAST "Choose the layout, not the colours.": say what it is or what to do; write a "Do not" sentence only to stop an error',
      'review.json step shelf reason: STE-WORD "Staff leverage the list each day.": use "use"',
    ])
  })

  it('finds a page that is not current', () => {
    const root = makeRepo()
    const dir = writeSample(root)
    buildReview(root, dir)
    writeSample(root, sample({ title: 'Changed' }))
    expect(has(checkReview(root, dir).errors, 'run `review build`')).toBe(true)
  })

  it('needs a reason for a proposed change, and 1 to 4 variants', () => {
    const noReason: Step = { ...step0(), reason: '' }
    const five: Step = {
      ...step0(),
      id: 'five',
      variants: ['A', 'B', 'C', 'D', 'E'].map(key => ({
        key,
        label: key,
        stage: { kind: 'text', text: key },
      })),
    }
    const r = run(sample({ steps: [noReason, five] }), false)
    expect(has(r.errors, 'shelf: a proposed change needs a reason')).toBe(true)
    expect(has(r.errors, 'five: a compare step needs 1 to 4 variants')).toBe(true)
  })

  it('refuses variant keys that do not make one set', () => {
    const mixed: Step = {
      ...step0(),
      variants: [
        { ...step0().variants[0]!, key: 'now' },
        { ...step0().variants[1]!, key: 'A' },
      ],
    }
    expect(has(run(sample({ steps: [mixed] }), false).errors, 'shelf: the variant keys')).toBe(true)
  })

  it('finds a stage file that is missing, a URL that is not https and a stage with no text', () => {
    const s: Step = {
      ...step0(),
      variants: [
        { key: 'A', label: 'a', stage: { kind: 'mockup', src: 'nope.html' } },
        { key: 'B', label: 'b', stage: { kind: 'url', src: 'http://example.com/' } },
        { key: 'C', label: 'c', stage: { kind: 'code' } },
      ],
    }
    const r = run(sample({ steps: [s] }), false)
    expect(has(r.errors, 'shelf/A: the stage file nope.html is missing')).toBe(true)
    expect(has(r.errors, 'shelf/B: a url stage must be https')).toBe(true)
    expect(has(r.errors, 'shelf/C: a code stage needs text')).toBe(true)
  })

  it('accepts a localhost URL', () => {
    const s: Step = {
      ...step0(),
      variants: [
        { key: 'proposal', label: 'x', stage: { kind: 'url', src: 'http://localhost:3000/holds' } },
      ],
    }
    expect(run(sample({ steps: [s] })).errors).toEqual([])
  })

  it('checks the evidence paths and lines', () => {
    const s: Step = { ...step0(), evidence: [{ ref: 'src/app.ts:9' }, { ref: 'src/none.ts:1' }] }
    const r = run(sample({ steps: [s] }), false)
    expect(has(r.errors, 'src/app.ts:9: the file has 3 lines')).toBe(true)
    expect(has(r.errors, 'src/none.ts:1: no such file')).toBe(true)
  })

  it('needs a linked PRD for a decision card in the evidence', () => {
    const s: Step = { ...step0(), evidence: [{ ref: 'DEC-1' }] }
    expect(has(run(sample({ steps: [s] }), false).errors, 'DEC-1: links.prd')).toBe(true)
  })

  it('checks the verdict sets', () => {
    const r = run(
      sample({
        verdicts: {
          mine: [{ id: 'yes', label: 'Yes' }],
          'now-proposed': [
            { id: 'a', label: '' },
            { id: 'a', label: 'B' },
          ],
        },
        steps: [{ ...step0(), verdicts: 'other' }],
      }),
      false,
    )
    expect(has(r.errors, 'verdicts.mine needs 2 to 6 choices')).toBe(true)
    expect(has(r.errors, 'verdicts.now-proposed: each choice needs a unique id and a label')).toBe(
      true,
    )
    expect(has(r.errors, 'shelf: the verdict set "other" is not there')).toBe(true)
  })

  it('warns at more than 15 steps', () => {
    const steps = Array.from({ length: 16 }, (_, i) => ({ ...sample().steps[1]!, id: `t${i}` }))
    const r = run(sample({ steps }))
    expect(r.errors).toEqual([])
    expect(r.warnings[0]).toMatch(/16 steps.*15.*split/)
  })

  it('warns at more than 15 minutes, also with fewer than 16 steps', () => {
    const steps = Array.from({ length: 8 }, (_, i) => ({ ...step0(), id: `c${i}` }))
    const r = run(sample({ steps }))
    expect(r.errors).toEqual([])
    expect(r.warnings).toEqual([expect.stringMatching(/about 16 minutes.*15/)])
  })

  it('warns at a title with an explainer, a reason that gives a pick, and a long context', () => {
    const anchored = { ...step0(), reason: 'The PRD picks A. We recommend it.' }
    const r = run(
      sample({
        title: 'Hold shelf: the layout',
        context: 'One. Two. Three. Four. Five.',
        steps: [anchored],
      }),
    )
    expect(r.errors).toEqual([])
    expect(r.warnings).toEqual([
      expect.stringMatching(/title: .*no colon and no dash/),
      expect.stringMatching(/context has 5 sentences/),
      expect.stringMatching(/shelf: the reason gives a pick.*trade-off/),
    ])
  })

  it('refuses a repoUrl or a published url that is not https', () => {
    const r = run(
      sample({ repoUrl: 'http://example.com/', published: { url: 'ftp://x', date: '2026-12-02' } }),
      false,
    )
    expect(has(r.errors, 'repoUrl must be an https URL')).toBe(true)
    expect(has(r.errors, 'published.url must be an https URL')).toBe(true)
  })

  it('finds text that looks like a secret', () => {
    const r = run(sample({ purpose: 'Use the key AKIAABCDEFGHIJKLMNOP to log in.' }), false)
    expect(has(r.errors, 'looks like a secret')).toBe(true)
  })

  it('needs a round that agrees with the steps after the review opens, and responses for applied', () => {
    const open = run(sample({ status: 'open' }))
    expect(has(open.errors, 'has no round')).toBe(true)
    const r = sample({ status: 'applied' })
    const at = makeRepo()
    const now = hashes(r, at, writeSample(at, r))
    r.rounds = [{ n: 1, opened: '2026-12-02', hashes: { ...now, shelf: 'old' } }]
    const applied = run(r)
    expect(has(applied.errors, 'the steps changed after round 1 opened: shelf')).toBe(true)
    expect(has(applied.errors, 'applied needs responses.json')).toBe(true)
  })

  it('checks the records of responses.json', () => {
    const root = makeRepo()
    const dir = writeSample(root)
    writeFileSync(
      join(dir, 'responses.json'),
      JSON.stringify({ records: [{ reviewer: '', role: 'boss', round: 0, answers: {} }] }),
    )
    buildReview(root, dir)
    const errors = checkReview(root, dir).errors
    expect(has(errors, 'responses.json record 1')).toBe(true)
  })

  it('needs the header, a step, the interview record and the changelog', () => {
    const r = run(
      sample({
        title: '',
        owner: '',
        status: 'done',
        deadline: 'soon',
        steps: [],
        interview: [],
        changelog: [],
      }),
      false,
    )
    for (const part of [
      'title',
      'owner',
      'status must be one of',
      'deadline must be YYYY-MM-DD',
      'one step or more',
      'interview',
      'changelog',
    ]) {
      expect(has(r.errors, part), part).toBe(true)
    }
  })
})
