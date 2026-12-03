// The security rules of a design review: who a record belongs to, what goes into the page while
// a round is open, the values that a record can have, the paths and the links.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { main } from '../../src/cli'
import { setStatus } from '../../src/design-review/actions'
import { buildReview, pageData } from '../../src/design-review/build'
import { checkReview } from '../../src/design-review/check'
import {
  cleanRecord,
  latest,
  linkOk,
  reviewerSlug,
  summarize,
  type ResponseRecord,
} from '../../src/design-review/core'
import { newReview } from '../../src/design-review/new'
import { mergeResponses, normalize } from '../../src/design-review/responses'
import { readResponses, readReview, stepHash, writeReview } from '../../src/design-review/review'
import { io, makeRepo, sample, writeSample } from './helpers'

const T = '2026-12-02T10:00:00.000Z'
const answer = (value: unknown, note = '') => ({ value, note, time: T })
const typed = (reviewer: string, answers: object, updated = T, over: object = {}) => ({
  review: '2026-12-02-shelf',
  reviewer,
  signedIn: false,
  role: 'design',
  round: 1,
  answers,
  updated,
  ...over,
})
const doc = (id: string | undefined, data: object) => ({ ...(id ? { id } : {}), data })
const rounds = (answers: object, updated = T) => ({ 1: { answers, updated } })

function openReview() {
  const root = makeRepo()
  const dir = writeSample(root)
  buildReview(root, dir)
  setStatus(root, dir, 'open')
  return { root, dir }
}

function closedReview() {
  const { root, dir } = openReview()
  setStatus(root, dir, 'closed')
  return { root, dir }
}

const put = (root: string, name: string, value: unknown) => {
  writeFileSync(join(root, name), JSON.stringify(value))
  return name
}
const putResponse = (dir: string, name: string, value: unknown) => {
  mkdirSync(join(dir, 'responses'), { recursive: true })
  writeFileSync(join(dir, 'responses', name), JSON.stringify(value))
}

describe('finding 1: who a record belongs to', () => {
  it('takes the reviewer of an export document from the document id only, and warns on a different body', () => {
    const out = normalize(
      doc('u_ana', { reviewer: 'u_owner', role: 'design', rounds: rounds({}) }),
      { channel: 'agent' },
    )
    expect(out.records.map(r => r.reviewer)).toEqual(['u_ana'])
    expect(out.warnings.join('\n')).toMatch(/u_ana: the document says the reviewer is "u_owner"/)
  })

  it('refuses an export document with no id, with a clear message', () => {
    const out = normalize(
      { docs: [doc(undefined, { reviewer: 'u_owner', role: 'design', rounds: rounds({}) })] },
      { channel: 'agent' },
    )
    expect(out.records).toEqual([])
    expect(out.warnings.join('\n')).toMatch(/has no document id/)
    const flat = normalize(
      { reviewer: 'u_x', role: 'design', rounds: rounds({}) },
      { channel: 'agent' },
    )
    expect(flat.records).toEqual([])
  })

  it('makes each file record a typed name, and refuses signedIn and a claude.ai id in a file', () => {
    const ok = normalize(typed('Ana Lee', {}), { channel: 'agent' })
    expect(ok.records[0]).toMatchObject({ reviewer: 'name:Ana Lee', signedIn: false })
    const signed = normalize(typed('u_owner', {}, T, { signedIn: true }), { channel: 'agent' })
    expect(signed.records).toEqual([])
    expect(signed.warnings.join('\n')).toMatch(/signedIn/)
    const id = normalize(typed('u_abcdefghijklmnopqrstuv', {}), { channel: 'agent' })
    expect(id.records).toEqual([])
    expect(id.warnings.join('\n')).toMatch(/claude\.ai user id/)
  })

  it('accepts no export document from responses/, the folder that reviewers write', () => {
    const out = normalize(doc('u_owner', { role: 'design', rounds: rounds({}) }), {
      channel: 'reviewer',
    })
    expect(out.records).toEqual([])
    expect(out.warnings.join('\n')).toMatch(/only from a file that the agent/)
  })

  it('lets no "9999" or future time win, and warns when two files claim one reviewer', () => {
    const { root, dir } = closedReview()
    putResponse(dir, 'ana.json', typed('Ana', { shelf: answer('current') }))
    putResponse(dir, 'ana-2.json', typed('Ana', { shelf: answer('proposed') }, '9999'))
    const f = put(
      root,
      'f.json',
      typed('Ana', { shelf: answer('proposed') }, '2999-01-01T00:00:00.000Z'),
    )
    const out = mergeResponses(root, dir, { files: [f] })
    expect(out.records).toHaveLength(1)
    expect(out.records[0]!.answers.shelf!.value).toBe('current')
    expect(out.warnings.join('\n')).toMatch(/name:Ana is in 3 files/)
  })

  it('compares the times as times in latest()', () => {
    const r = (updated: string, value: string): ResponseRecord => ({
      reviewer: 'a',
      role: 'design',
      round: 1,
      updated,
      answers: { shelf: answer(value) } as ResponseRecord['answers'],
    })
    expect(latest([r(T, 'x'), r('9999', 'y')]).records[0]!.answers.shelf!.value).toBe('x')
    expect(
      latest([r('2026-12-02T09:00:00Z', 'x'), r(T, 'y')]).records[0]!.answers.shelf!.value,
    ).toBe('y')
  })
})

describe('finding 2: open-round answers stay out of the page, and progress writes nothing', () => {
  it('refuses merge on an open review unless --force-open, and keeps the open round out of the page', () => {
    const { root, dir } = openReview()
    const f = put(root, 'f.json', typed('Ana', { shelf: answer('proposed') }))
    expect(() => mergeResponses(root, dir, { files: [f] })).toThrow(/--force-open/)
    mergeResponses(root, dir, { files: [f], forceOpen: true })
    expect(readResponses(dir)).toHaveLength(1)
    const page = () => pageData(readFileSync(join(dir, 'index.html'), 'utf8'))
    expect(page().responses).toEqual([])
    expect(readFileSync(join(dir, 'index.html'), 'utf8')).not.toContain('name:Ana')
    setStatus(root, dir, 'closed')
    expect(page().responses).toHaveLength(1)
  })

  it('prints only who answered and how far with `review progress`, and writes no file', async () => {
    const { root, dir } = openReview()
    putResponse(dir, 'ana.json', typed('Ana', { shelf: answer('change', 'A secret note.') }))
    const o = io(root)
    const code = await main(['review', 'progress', 'docs/design-reviews/2026-12-02-shelf'], o)
    const text = o.lines.join('\n')
    expect(code).toBe(0)
    expect(text).toContain('Ana (design): 1 of 2 steps')
    expect(text).not.toContain('secret')
    expect(text).not.toContain('change')
    expect(existsSync(join(dir, 'responses.json'))).toBe(false)
  })

  it('tells the real guarantee in the invite', async () => {
    const { inviteText } = await import('../../src/design-review/report')
    const r = sample()
    expect(inviteText(r, { link: 'https://claude.ai/x' })).toContain(
      'Other reviewers do not see your answers until the review closes. The owner and the editors of this page can read them.',
    )
    expect(inviteText(r, { path: 'docs/x' })).toContain(
      'Response files are in the repo: anyone with access to the repo can read them.',
    )
  })
})

describe('finding 4: answers after the close', () => {
  it('merges the results/all snapshot, and drops export records newer than the close', () => {
    const { root, dir } = closedReview()
    const closedAt = '2026-12-02T12:00:00.000Z'
    const snap = put(root, 'snap.json', {
      closedAt,
      records: [
        {
          reviewer: 'u_ana',
          role: 'design',
          round: 1,
          answers: { shelf: answer('proposed') },
          updated: T,
          signedIn: true,
        },
      ],
    })
    const late = put(root, 'late.json', [
      doc('u_ana', {
        role: 'design',
        rounds: rounds({ shelf: answer('current') }, '2026-12-02T13:00:00.000Z'),
      }),
    ])
    const out = mergeResponses(root, dir, { files: [late], snapshot: snap })
    expect(out.records).toHaveLength(1)
    expect(out.records[0]).toMatchObject({ reviewer: 'u_ana', signedIn: true })
    expect(out.records[0]!.answers.shelf!.value).toBe('proposed')
    expect(out.warnings.join('\n')).toMatch(/after the close/)
  })

  it('takes the close time from --closed-at too', () => {
    const { root, dir } = closedReview()
    const late = put(root, 'late.json', [
      doc('u_bo', { role: 'engineer', rounds: rounds({ shelf: answer('current') }) }),
    ])
    const out = mergeResponses(root, dir, { files: [late], closedAt: '2026-12-02T09:00:00.000Z' })
    expect(out.records).toEqual([])
  })
})

describe('finding 5: values, roles and prototype keys', () => {
  const r = sample()
  const rec = (role: string, answers: object): ResponseRecord => ({
    reviewer: `name:${role}`,
    role,
    round: 1,
    updated: T,
    answers: answers as ResponseRecord['answers'],
  })

  it('counts no "constructor" value and keeps a "constructor" role out of the notes', () => {
    const sums = summarize(r, [
      rec('constructor', { shelf: answer('constructor', 'n') }),
      rec('design', { shelf: answer('proposed', 'ok') }),
    ])
    expect(sums[0]!.counts).toEqual({ proposed: 1, current: 0, change: 0 })
    expect(sums[0]!.total).toBe(1)
  })

  it('drops answers that are not choices, and records of an unknown role', () => {
    const out = cleanRecord(
      r,
      rec('design', {
        shelf: answer(['proposed']),
        words: { value: 'Fine.', note: 5, time: T },
        constructor: answer('x'),
      }),
      Date.now(),
    )
    expect(out.record!.answers).toEqual({})
    expect(out.dropped).toHaveLength(3)
    expect(cleanRecord(r, rec('constructor', {}), Date.now()).record).toBeNull()
    expect(cleanRecord(r, null as unknown as ResponseRecord, Date.now()).record).toBeNull()
    const long = cleanRecord(
      r,
      rec('design', { shelf: answer('change', 'x'.repeat(5000)) }),
      Date.now(),
    )
    expect(long.record!.answers).toEqual({})
  })

  it('keeps a valid choice with no note, and drops a "constructor" answer in merge', () => {
    const { root, dir } = closedReview()
    const f = put(root, 'f.json', [
      typed('Ana', { shelf: answer('constructor') }, T, { role: 'constructor' }),
      typed('Bo', { shelf: answer('change'), words: answer('constructor') }),
    ])
    const out = mergeResponses(root, dir, { files: [f] })
    expect(out.records.map(x => x.reviewer)).toEqual(['name:Bo'])
    expect(out.records[0]!.answers.shelf!.value).toBe('change')
    expect(out.warnings.join('\n')).toMatch(/role "constructor"/)
  })
})

describe('finding 6: paths stay in the repo', () => {
  const outside = (dir: string) => {
    const r = sample()
    r.steps[0]!.variants[0]!.stage = { kind: 'mockup', src: '../../../../outside.html' }
    writeReview(dir, r)
  }

  it('refuses a stage file outside the repo in build, before it removes stages/, and in check', () => {
    const root = makeRepo()
    const dir = writeSample(root)
    buildReview(root, dir)
    writeFileSync(join(root, '../outside.html'), '<p>x</p>')
    outside(dir)
    expect(() => buildReview(root, dir)).toThrow(/outside the repo/)
    expect(existsSync(join(dir, 'stages'))).toBe(true)
    expect(checkReview(root, dir).errors.join('\n')).toMatch(/outside the repo/)
  })

  it('refuses a stage file outside the repo in the step hash', () => {
    const root = makeRepo()
    const dir = writeSample(root)
    outside(dir)
    expect(() => stepHash(readReview(dir).steps[0]!, { root, dir })).toThrow(/outside the repo/)
  })

  it('refuses a mock-up that is not .html and an image that is not an image in build', () => {
    const root = makeRepo()
    const dir = writeSample(root)
    const r = sample()
    r.steps[0]!.variants[0]!.stage = { kind: 'image', src: '../../../mock/a.html' }
    writeReview(dir, r)
    expect(() => buildReview(root, dir)).toThrow(/png, jpg/)
    writeFileSync(join(root, 'src/x.txt'), 'x')
    r.steps[0]!.variants[0]!.stage = { kind: 'mockup', src: '../../../src/x.txt' }
    writeReview(dir, r)
    expect(() => buildReview(root, dir)).toThrow(/\.html/)
  })

  it('refuses --from-prd and --from-one-pager outside the repo', () => {
    const root = makeRepo()
    const base = { slug: 'x', title: 'Shelf review', owner: 'O', date: '2026-12-02' }
    expect(() =>
      newReview(root, { ...base, fromPrd: '../elsewhere', decisions: ['DEC-1'] }),
    ).toThrow(/outside the repo/)
    expect(() => newReview(root, { ...base, fromOnePager: '/etc' })).toThrow(/outside the repo/)
  })
})

describe('finding 7: link schemes', () => {
  it('accepts https, http to localhost and relative links only', () => {
    for (const ok of [
      'https://x.org/a',
      'http://localhost:3000/a',
      'http://127.0.0.1/',
      '../a.html',
      '#x',
      'a.html#k=v',
    ])
      expect(linkOk(ok), ok).toBe(true)
    for (const bad of [
      'javascript:alert(1)',
      'java\tscript:alert(1)',
      ' javascript:x',
      '//evil.org/x',
      'http://evil.org',
      'http://localhost.evil.org/',
      'data:text/html,x',
      '\\\\evil.org',
      'vbscript:x',
    ])
      expect(linkOk(bad), bad).toBe(false)
  })

  it('fails check and refuses build for an evidence link with a bad scheme', () => {
    const root = makeRepo()
    const r = sample()
    r.steps[0]!.evidence = [{ ref: 'src/app.ts:2', href: 'javascript:alert(1)' }]
    const dir = writeSample(root, r)
    expect(() => buildReview(root, dir)).toThrow(/link/)
    expect(checkReview(root, dir).errors.join('\n')).toMatch(
      /shelf: the link javascript:alert\(1\)/,
    )
  })
})

describe('finding 8: anonymous records in the repo', () => {
  it('writes Reviewer 1…n with --anonymous, and keeps the map in a git-ignored folder', () => {
    const { root, dir } = closedReview()
    const f = put(root, 'f.json', [
      typed('Ana', { shelf: answer('proposed') }),
      typed('Bo', { shelf: answer('current') }),
    ])
    mergeResponses(root, dir, { files: [f], anonymous: true })
    const names = readResponses(dir)!
      .map(x => x.reviewer)
      .sort()
    expect(names).toEqual(['Reviewer 1', 'Reviewer 2'])
    const page = readFileSync(join(dir, 'index.html'), 'utf8')
    expect(page).not.toContain('Ana')
    const priv = join(root, '.skillsaw/private')
    expect(readFileSync(join(priv, '.gitignore'), 'utf8').trim()).toBe('*')
    const map = JSON.parse(readFileSync(join(priv, 'design-review/2026-12-02-shelf.json'), 'utf8'))
    expect(map['name:Ana']).toMatch(/^Reviewer [12]$/)
    expect(readResponses(dir)!.every(x => x.signedIn === false)).toBe(true)
    mergeResponses(root, dir, { files: [f], anonymous: true })
    expect(
      readResponses(dir)!
        .map(x => x.reviewer)
        .sort(),
    ).toEqual(names)
  })

  it('keeps signedIn of a snapshot record that it makes anonymous', () => {
    const { root, dir } = closedReview()
    const snap = put(root, 'snap.json', {
      closedAt: '2026-12-02T12:00:00.000Z',
      records: [
        { reviewer: 'u_ana', role: 'design', round: 1, answers: {}, updated: T, signedIn: true },
      ],
    })
    mergeResponses(root, dir, { snapshot: snap, anonymous: true })
    expect(readResponses(dir)![0]).toMatchObject({ reviewer: 'Reviewer 1', signedIn: true })
  })

  it('reads anonymousInRepo from review.json', () => {
    const { root, dir } = closedReview()
    writeReview(dir, { ...readReview(dir), anonymousInRepo: true })
    mergeResponses(root, dir, {
      files: [put(root, 'f.json', typed('Ana', { shelf: answer('proposed') }))],
    })
    expect(readResponses(dir)![0]!.reviewer).toBe('Reviewer 1')
  })
})

describe('finding 9 and 10: the respond path and other input', () => {
  it('makes a slug of a-z, 0-9 and hyphens only', () => {
    expect(reviewerSlug('Ana Lee')).toBe('ana-lee')
    expect(reviewerSlug('../../Zoë!')).toBe('zo')
    expect(reviewerSlug('!!!')).toBe('reviewer')
  })

  it('skips a file of responses/ whose name is not a slug', () => {
    const { root, dir } = closedReview()
    putResponse(dir, 'Bad Name.json', typed('Ana', { shelf: answer('proposed') }))
    const out = mergeResponses(root, dir, { files: [] })
    expect(out.records).toEqual([])
    expect(out.warnings.join('\n')).toMatch(/Bad Name\.json: the file name/)
  })

  it('refuses a file over 2 MB and input that is nested too deep', () => {
    const { root, dir } = closedReview()
    const big = put(root, 'big.json', { pad: 'x'.repeat(2_100_000) })
    expect(() => mergeResponses(root, dir, { files: [big] })).toThrow(/2 MB/)
    let deep: unknown = typed('Ana', { shelf: answer('proposed') })
    for (let i = 0; i < 10; i++) deep = [deep]
    expect(normalize(deep, { channel: 'agent' }).records).toEqual([])
  })

  it('warns when the step ids of an export do not agree with the review', () => {
    const { root, dir } = closedReview()
    const f = put(root, 'f.json', [
      doc('u_a', { role: 'design', rounds: rounds({ other: answer('x') }) }),
    ])
    expect(mergeResponses(root, dir, { files: [f] }).warnings.join('\n')).toMatch(
      /other: no such step/,
    )
  })
})
