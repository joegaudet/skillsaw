import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { newRound, setStatus } from '../../src/design-review/actions'
import { buildReview, pageData } from '../../src/design-review/build'
import { checkReview } from '../../src/design-review/check'
import { inviteText, summaryText } from '../../src/design-review/report'
import { mergeResponses, normalize } from '../../src/design-review/responses'
import { readResponses, readReview, writeReview } from '../../src/design-review/review'
import { makeRepo, sample, writeSample } from './helpers'

const answer = (value: unknown, note = '') => ({ value, note, time: '2026-12-02T10:00:00Z' })
const file = (
  reviewer: string,
  role: string,
  answers: object,
  updated = '2026-12-02T10:00:00Z',
) => ({
  review: '2026-12-02-shelf',
  reviewer,
  signedIn: false,
  role,
  round: 1,
  answers,
  updated,
})

function openReview() {
  const root = makeRepo()
  const dir = writeSample(root)
  buildReview(root, dir)
  setStatus(root, dir, 'open')
  return { root, dir }
}

/** A review after round 1 closes: `review merge` runs then. */
function closedReview() {
  const { root, dir } = openReview()
  setStatus(root, dir, 'closed')
  return { root, dir }
}

describe('normalize', () => {
  it('reads a downloaded file, a list, and an export of the claude.ai responses collection', () => {
    const dl = file('Ana', 'design', { shelf: answer('proposed') })
    expect(normalize(dl).records).toHaveLength(1)
    const exported = {
      docs: [
        {
          id: 'u_1',
          data: {
            reviewer: 'u_1',
            role: 'engineer',
            rounds: { 1: { answers: { shelf: answer('current') }, updated: 'x' } },
          },
        },
      ],
    }
    expect(normalize(exported).records).toEqual([
      {
        reviewer: 'u_1',
        role: 'engineer',
        round: 1,
        answers: { shelf: answer('current') },
        updated: 'x',
        signedIn: true,
      },
    ])
    expect(normalize([dl, dl]).records).toHaveLength(2)
  })

  it('warns about a file that is not a response, a bad role and a bad round', () => {
    expect(normalize({ hello: 1 }).warnings[0]).toMatch(/not a response/)
    expect(normalize(file('Ana', 'boss', {})).warnings[0]).toMatch(/role "boss"/)
    expect(normalize({ ...file('Ana', 'design', {}), round: 0 }).warnings[0]).toMatch(/round/)
  })
})

describe('review merge', () => {
  it('merges the files of responses/ and the given files, newest first, and lists replaced answers', () => {
    const { root, dir } = closedReview()
    mkdirSync(join(dir, 'responses'))
    writeFileSync(
      join(dir, 'responses/ana.json'),
      JSON.stringify(file('Ana', 'design', { shelf: answer('current') }, '2026-12-02T09:00:00Z')),
    )
    const later = join(root, 'later.json')
    writeFileSync(
      later,
      JSON.stringify(file('Ana', 'design', { shelf: answer('proposed') }, '2026-12-02T11:00:00Z')),
    )
    const out = mergeResponses(root, dir, { files: [later] })
    expect(out.records).toHaveLength(1)
    expect(out.warnings.join('\n')).toMatch(/Ana round 1: the newer answers replace shelf/)
    expect(readResponses(dir)![0]!.answers.shelf!.value).toBe('proposed')
    expect(pageData(readFileSync(join(dir, 'index.html'), 'utf8')).responses).toHaveLength(1)
    expect(checkReview(root, dir).errors).toEqual([])
  })

  it('skips a response file of another review', () => {
    const { root, dir } = closedReview()
    const f = join(root, 'f.json')
    writeFileSync(
      f,
      JSON.stringify({ ...file('Bo', 'engineer', { shelf: answer('current') }), review: 'other' }),
    )
    const out = mergeResponses(root, dir, { files: [f] })
    expect(out.records).toEqual([])
    expect(out.warnings.join('\n')).toMatch(/Bo: the record is for the review "other"/)
  })

  it('drops an answer to a step that the review does not have', () => {
    const { root, dir } = closedReview()
    const f = join(root, 'f.json')
    writeFileSync(
      f,
      JSON.stringify(file('Bo', 'engineer', { gone: answer('x'), shelf: answer('current') })),
    )
    const out = mergeResponses(root, dir, { files: [f] })
    expect(out.warnings.join('\n')).toMatch(/name:Bo: gone: no such step/)
    expect(Object.keys(out.records[0]!.answers)).toEqual(['shelf'])
  })
})

describe('review summary and invite', () => {
  it('prints the counts, the split, the notes by role and an empty slot for the agent', () => {
    const { root, dir } = closedReview()
    const f = join(root, 'f.json')
    writeFileSync(
      f,
      JSON.stringify([
        file('Ana', 'design', {
          shelf: answer('change', 'Too dense.'),
          words: answer('More space.'),
        }),
        file('Bo', 'engineer', { shelf: answer('proposed') }),
      ]),
    )
    mergeResponses(root, dir, { files: [f] })
    const text = summaryText(readReview(dir), readResponses(dir)!)
    expect(text).toContain('Use proposed: 1 · Keep current: 0 · Needs change: 1')
    expect(text).toContain('Split: YES')
    expect(text).toContain('design: Ana (Needs change): Too dense.')
    expect(text).toContain('Bo (engineer): 1 of 2 steps')
    expect(text).toContain('Recommendation (agent): <the agent writes this; the CLI does not>')
  })

  it('writes a short invite with the purpose, the time, the deadline and the link', () => {
    const r = sample({ deadline: '2026-12-09' })
    const text = inviteText(r, { link: 'https://claude.ai/code/artifact/x' })
    expect(text).toContain('Choose the layout of the hold shelf.')
    expect(text).toContain('about 3 minutes')
    expect(text).toContain('before 2026-12-09')
    expect(text).toContain('https://claude.ai/code/artifact/x')
    const local = inviteText(r, { path: 'docs/design-reviews/2026-12-02-shelf' })
    expect(local).toContain('/skillsaw:design-review respond docs/design-reviews/2026-12-02-shelf')
    expect(text).toContain('A note is necessary for "Needs change".')
    expect(text).not.toContain('Reject')
  })

  it('puts the context before the purpose, and names no note rule for steps with no such verdict', () => {
    const r = sample({ context: 'The shelf holds the books that readers asked for.' })
    r.steps = r.steps.filter(s => s.type !== 'compare')
    const text = inviteText(r, { link: 'https://claude.ai/code/artifact/x' })
    expect(text).toContain(
      'The shelf holds the books that readers asked for. Choose the layout of the hold shelf.',
    )
    expect(text).not.toContain('A note is necessary')
  })
})

describe('review round with a changed stage file and a key order', () => {
  it('opens a round when a mock-up file changes, and ignores the order of the keys', () => {
    const { root, dir } = openReview()
    const r = readReview(dir)
    r.steps[1] = JSON.parse(JSON.stringify({ variants: [], ...r.steps[1] }))
    writeReview(dir, r)
    expect(checkReview(root, dir).errors.join('\n')).not.toMatch(/the steps changed/)
    setStatus(root, dir, 'closed')
    writeFileSync(join(root, 'mock/b.html'), '<!doctype html><title>B</title><p>B2</p>')
    expect(newRound(root, dir)).toEqual(['shelf'])
  })
})

describe('review status and round', () => {
  it('opens round 1, closes, and refuses applied with no responses', () => {
    const { root, dir } = openReview()
    expect(readReview(dir).rounds).toHaveLength(1)
    expect(checkReview(root, dir).errors).toEqual([])
    setStatus(root, dir, 'closed')
    expect(() => setStatus(root, dir, 'applied')).toThrow(/responses.json/)
    expect(() => setStatus(root, dir, 'draft')).toThrow(/cannot go from closed to draft/)
  })

  it('opens a round with the changed steps only, and refuses a round with no change', () => {
    const { root, dir } = openReview()
    setStatus(root, dir, 'closed')
    expect(() => newRound(root, dir)).toThrow(/no step changed/)
    const r = readReview(dir)
    r.steps[1]!.prompt = 'What else?'
    writeReview(dir, r)
    expect(newRound(root, dir)).toEqual(['words'])
    const after = readReview(dir)
    expect(after.status).toBe('open')
    expect(after.rounds.map(x => x.n)).toEqual([1, 2])
    expect(pageData(readFileSync(join(dir, 'index.html'), 'utf8')).active).toEqual(['words'])
    expect(checkReview(root, dir).errors).toEqual([])
  })
})
