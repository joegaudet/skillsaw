import { describe, expect, it } from 'vitest'
import {
  activeIds,
  answerProblem,
  choicesFor,
  estimateMinutes,
  latest,
  noteText,
  progressOf,
  setName,
  stepSince,
  summarize,
  type Review,
  type Round,
  type ResponseRecord,
  type Step,
} from '../../src/design-review/core'

const nowProposed: Step = {
  id: 'list',
  section: 'Screens',
  type: 'compare',
  title: 'The hold list',
  prompt: 'Which list do you want?',
  reason: 'The list is long.',
  variants: [
    { key: 'now', label: 'Now', stage: { kind: 'text', text: 'Old' } },
    { key: 'proposed', label: 'Proposed', stage: { kind: 'text', text: 'New' } },
  ],
}
const options: Step = {
  id: 'store',
  section: 'Decisions',
  type: 'compare',
  title: 'Where do holds live?',
  prompt: 'Pick one.',
  reason: 'Two stores fit.',
  variants: ['A', 'B', 'C'].map(key => ({ key, label: `Store ${key}` })),
}
const proposal: Step = {
  ...nowProposed,
  id: 'badge',
  variants: [{ key: 'proposal', label: 'Badge' }],
}
const rank: Step = {
  id: 'order',
  section: 'More',
  type: 'rank',
  title: 'Order',
  prompt: 'Rank them.',
  variants: [],
  choices: ['Speed', 'Cost', 'Look'],
}
const scale: Step = {
  id: 'clear',
  section: 'More',
  type: 'scale',
  title: 'Clear?',
  prompt: 'How clear?',
  variants: [],
}

function review(steps: Step[], rounds: Review['rounds'] = []): Review {
  return {
    title: 'T',
    purpose: 'P',
    owner: 'O',
    status: 'open',
    rounds,
    steps,
    interview: [],
    changelog: [],
  }
}

const rec = (
  reviewer: string,
  role: string,
  answers: ResponseRecord['answers'],
  round = 1,
  updated = '2026-12-02T10:00:00Z',
): ResponseRecord => ({ reviewer, role, round, answers, updated })
const a = (value: string | number | string[], note = '') => ({
  value,
  note,
  time: '2026-12-02T10:00:00Z',
})

describe('verdict sets', () => {
  it('chooses the set from the variant keys', () => {
    expect(setName(nowProposed)).toBe('now-proposed')
    expect(setName(proposal)).toBe('proposal')
    expect(setName(options)).toBe('options')
    expect(setName({ ...options, verdicts: 'mine' })).toBe('mine')
  })

  it('gives the default labels, the renamed labels and the options with None', () => {
    const r = review([nowProposed, options])
    expect(choicesFor(r, nowProposed).map(c => c.label)).toEqual([
      'Use proposed',
      'Keep current',
      'Needs change',
    ])
    r.verdicts = {
      'now-proposed': [
        { id: 'proposed', label: 'Ship it' },
        { id: 'current', label: 'No' },
      ],
    }
    expect(choicesFor(r, nowProposed).map(c => c.label)).toEqual(['Ship it', 'No'])
    expect(choicesFor(r, options).map(c => c.id)).toEqual(['A', 'B', 'C', 'none'])
    expect(choicesFor(r, scale).map(c => c.id)).toEqual(['1', '2', '3', '4', '5'])
    expect(choicesFor(r, rank)).toEqual([])
  })

  it('needs a note for Needs change and Reject, and a full order for a rank', () => {
    const r = review([nowProposed, proposal, rank])
    expect(answerProblem(r, nowProposed, undefined)).toMatch(/no answer/)
    expect(answerProblem(r, nowProposed, a('change'))).toMatch(/note/)
    expect(answerProblem(r, nowProposed, a('change', 'Make it short.'))).toBe('')
    expect(answerProblem(r, proposal, a('reject'))).toMatch(/note/)
    expect(answerProblem(r, proposal, a('accept'))).toBe('')
    expect(answerProblem(r, nowProposed, a('maybe'))).toMatch(/not a choice/)
    expect(answerProblem(r, rank, a(['Cost', 'Speed']))).toMatch(/each choice/)
    expect(answerProblem(r, rank, a(['Cost', 'Speed', 'Look']))).toBe('')
  })
})

describe('rounds', () => {
  const rounds: Round[] = [
    { n: 1, opened: '2026-12-01', hashes: { list: 'h1', store: 's1' } },
    { n: 2, opened: '2026-12-05', hashes: { list: 'h2', store: 's1', order: 'o1' } },
  ]
  it('finds the round in which each step got its current content', () => {
    const r = review([nowProposed, options, rank], rounds)
    expect(stepSince(r, 'list')).toBe(2)
    expect(stepSince(r, 'store')).toBe(1)
    expect(stepSince(r, 'order')).toBe(2)
    expect(activeIds(r)).toEqual(['list', 'order'])
    expect(activeIds(review([nowProposed, options]))).toEqual(['list', 'store'])
  })

  it('keeps an answer of round 1 for a step that did not change, and drops it for a changed step', () => {
    const r = review([nowProposed, options], rounds)
    const records = [rec('u1', 'design', { list: a('current'), store: a('A') })]
    const s = summarize(r, records)
    expect(s.find(x => x.id === 'store')!.total).toBe(1)
    expect(s.find(x => x.id === 'list')!.total).toBe(0)
  })
})

describe('summarize', () => {
  it('counts each choice, flags a split and groups the notes by role', () => {
    const r = review([nowProposed])
    const s = summarize(r, [
      rec('u1', 'engineer', { list: a('proposed') }),
      rec('u2', 'design', { list: a('change', 'Too dense.') }),
    ])[0]!
    expect(s.counts).toEqual({ proposed: 1, current: 0, change: 1 })
    expect(s.split).toBe(true)
    expect(s.notes).toEqual({ design: [{ reviewer: 'u2', value: 'change', note: 'Too dense.' }] })
  })

  it('does not flag two thirds as a split', () => {
    const r = review([options])
    const s = summarize(r, [
      rec('u1', 'engineer', { store: a('A') }),
      rec('u2', 'design', { store: a('A') }),
      rec('u3', 'product', { store: a('B') }),
    ])[0]!
    expect(s.split).toBe(false)
    expect(s.top).toBe('A')
  })

  it('counts the first place of a rank and flags a wide scale', () => {
    const r = review([rank, scale])
    const [order, clear] = summarize(r, [
      rec('u1', 'engineer', { order: a(['Cost', 'Speed', 'Look']), clear: a(1) }),
      rec('u2', 'design', { order: a(['Cost', 'Look', 'Speed']), clear: a(5) }),
    ])
    expect(order!.counts).toEqual({ Speed: 0, Cost: 2, Look: 0 })
    expect(order!.split).toBe(false)
    expect(clear!.split).toBe(true)
  })
})

describe('latest', () => {
  it('keeps the newest record of each reviewer and round, and lists the replaced answers', () => {
    const old = rec(
      'u1',
      'design',
      { list: a('current'), store: a('A') },
      1,
      '2026-12-02T09:00:00Z',
    )
    const now = rec(
      'u1',
      'design',
      { list: a('proposed'), store: a('A') },
      1,
      '2026-12-02T11:00:00Z',
    )
    const other = rec('u1', 'design', { list: a('proposed') }, 2)
    const out = latest([now, old, other])
    expect(out.records).toEqual([now, other])
    expect(out.replaced).toEqual([{ reviewer: 'u1', round: 1, steps: ['list'] }])
  })
})

describe('progress and time', () => {
  it('counts the answered active steps of the current round', () => {
    const r = review([nowProposed, options])
    expect(progressOf(r, rec('u1', 'design', { list: a('change') }))).toEqual({
      answered: 0,
      total: 2,
    })
    expect(progressOf(r, rec('u1', 'design', { list: a('current') }))).toEqual({
      answered: 1,
      total: 2,
    })
  })
  it('gives about one minute for each step and more for a compare', () => {
    expect(estimateMinutes([nowProposed, rank, scale])).toBe(4)
  })
  it('names only the choices that need a note in the steps', () => {
    const r = review([nowProposed, options])
    expect(noteText(r, [options, rank, scale])).toBe('')
    expect(noteText(r, [nowProposed, options])).toBe('A note is necessary for "Needs change".')
    const proposal: Step = {
      ...nowProposed,
      id: 'p',
      variants: [{ key: 'proposal', label: 'P', stage: { kind: 'text', text: 'P' } }],
    }
    expect(noteText(r, [nowProposed, proposal])).toBe(
      'A note is necessary for "Needs change" and "Reject".',
    )
  })
})
