import { describe, expect, it } from 'vitest'
import { treeErrors, type Ladder, type Page, type TreeFile } from '../../src/tree/core'
import {
  findParent,
  ladderKey,
  putRung,
  resolveParent,
  rungOf,
  type PageRef,
} from '../../src/tree/ladders'

const URL1 = 'https://claude.ai/artifact/0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRS'

/** A round record of an invented product: round 2 of 5, health 71 to 74, one open Nit. */
const round = (n = 2, over: Record<string, unknown> = {}) => ({
  round: n,
  rounds: 5,
  head: '3f9c2ab0e1d2c3b4a5968778695a4b3c2d1e0f9a',
  report: URL1,
  score: { before: 71, after: 74 },
  findings: [
    { severity: 'Important', state: 'fixed' },
    { severity: 'Important', state: 'accepted' },
    { severity: 'Nit', state: 'not-fixed' },
  ],
  ...over,
})

const AT = { date: '2026-12-02', author: 'Dana Okafor (agent)' }

const page = (key: string, over: Partial<Page> = {}): Page => ({
  key,
  kind: key.split('/')[0]!,
  title: key,
  status: 'Draft',
  state: 'draft',
  owner: 'Dana Okafor',
  summary: '',
  date: '2026-11-03',
  changes: [],
  cites: [],
  ...over,
})

const PRD = 'prd/2026-11-03-notebook-export-jobs'
const WORK = [1, 2, 3, 4, 5].map(i => ({
  id: `WI-${i}`,
  title: `Work item ${i}`,
  issue: i === 4 ? 'https://linear.app/fernbook/issue/NB-104/export-dialog' : '',
}))
const REFS: PageRef[] = [
  { key: PRD, path: `docs/${PRD}/index.html`, workItems: WORK },
  {
    key: 'adr/0001-export-jobs-on-the-queue',
    path: 'docs/adr/0001-export-jobs-on-the-queue/index.html',
    workItems: [],
  },
]

const ladder = (over: Partial<Ladder> = {}): Ladder => ({
  title: 'Export dialog with progress',
  branch: 'wi-3-export-dialog',
  pr: 219,
  state: 'open',
  rungs: [rungOf(round(1, { score: { before: 68, after: 71 } }), { ...AT, date: '2026-12-01' })],
  ...over,
})

describe('a rung', () => {
  it('has the round, the URL, the date, the author, the health and the open findings', () => {
    expect(rungOf(round(), AT)).toEqual({
      round: 2,
      rounds: 5,
      date: '2026-12-02',
      author: 'Dana Okafor (agent)',
      url: URL1,
      head: '3f9c2ab',
      health: [71, 74],
      open: { Nit: 1 },
    })
  })

  it('has null health when the record has no score', () => {
    expect(rungOf(round(1, { score: undefined, rounds: undefined }), AT)).toMatchObject({
      health: [null, null],
    })
    expect(rungOf(round(1, { rounds: undefined }), AT)).not.toHaveProperty('rounds')
  })

  it('replaces the rung of the same round and keeps the rungs in round order', () => {
    const l = putRung(ladder(), rungOf(round(3), AT))
    const again = putRung(putRung(l, rungOf(round(2), AT)), {
      ...rungOf(round(2), AT),
      health: [71, 76],
    })
    expect(again.rungs.map(r => r.round)).toEqual([1, 2, 3])
    expect(again.rungs[1]!.health).toEqual([71, 76])
  })

  it('adds 450 bytes or less to tree.json (NFR-3)', () => {
    const tree = (l: Ladder): TreeFile => ({
      title: 'Knowledge base',
      owner: 'Dana',
      groups: [],
      place: {},
      published: {},
      artifacts: { [ladderKey(l.branch)]: l },
    })
    let l = ladder()
    const before = JSON.stringify(tree(l), null, 2).length
    for (let n = 2; n <= 50; n++) l = putRung(l, rungOf(round(n), AT))
    expect(JSON.stringify(tree(l), null, 2).length - before).toBeLessThanOrEqual(49 * 450)
  })
})

describe('the key of a ladder', () => {
  it('is polish/ and the branch as a slug', () => {
    expect(ladderKey('wi-3-export-dialog')).toBe('polish/wi-3-export-dialog')
    expect(ladderKey('Dana/NB-104 Export')).toBe('polish/dana-nb-104-export')
  })
})

describe('the parent of a --parent flag', () => {
  it('takes a page folder, a page file or a key, with an optional work item', () => {
    expect(resolveParent(`docs/${PRD}#WI-3`, REFS)).toBe(`${PRD}#WI-3`)
    expect(resolveParent(`docs/${PRD}/`, REFS)).toBe(PRD)
    expect(resolveParent(`./docs/${PRD}/index.html`, REFS)).toBe(PRD)
    expect(resolveParent(`${PRD}#WI-5`, REFS)).toBe(`${PRD}#WI-5`)
  })

  it('names the work items of the PRD when the work item is not on it', () => {
    expect(() => resolveParent(`docs/${PRD}#WI-9`, REFS)).toThrow(
      /WI-9 is not a work item of prd\/2026-11-03-notebook-export-jobs: it has WI-1 to WI-5/,
    )
  })

  it('refuses a folder that is not a page of the tree', () => {
    expect(() => resolveParent('docs/prd/nothing', REFS)).toThrow(/not a page of the tree/)
  })
})

describe('the parent from the pull request', () => {
  const find = (body: string, branch = 'wi-3-export-dialog') =>
    findParent({
      body,
      branch,
      pages: REFS,
      pagesUrl: 'https://fernbook.example/notebooks',
      published: { [PRD]: { url: 'https://claude.ai/code/artifact/abc' } },
      repo: 'fernbook/notebooks',
    })

  it('takes a relative link of the body', () => {
    expect(find(`Builds [WI-3](docs/${PRD}/index.html#WI-3).`)).toEqual({
      parent: `${PRD}#WI-3`,
      from: 'pr-body',
    })
  })

  it('takes a link under the pages URL', () => {
    expect(find(`Plan: https://fernbook.example/notebooks/docs/${PRD}/index.html#WI-3`)).toEqual({
      parent: `${PRD}#WI-3`,
      from: 'pr-body',
    })
  })

  it('takes the published claude.ai link of a page', () => {
    expect(find('See https://claude.ai/code/artifact/abc#WI-2 for the plan.')).toEqual({
      parent: `${PRD}#WI-2`,
      from: 'pr-body',
    })
  })

  it('takes a GitHub link of a page of this repo, and no page of another repo', () => {
    const blob = `https://github.com/fernbook/notebooks/blob/HEAD/docs/${PRD}/index.html`
    expect(find(`Plan: ${blob}`)).toEqual({ parent: PRD, from: 'pr-body' })
    expect(find(`Plan: ${blob.replace('fernbook/notebooks', 'other/repo')}`)).toBeUndefined()
  })

  it('keeps the page and drops a work item that is not on it', () => {
    expect(find(`[plan](docs/${PRD}/#WI-8)`)).toEqual({ parent: PRD, from: 'pr-body' })
  })

  it('takes the work item whose data-issue is the ticket URL of the body', () => {
    expect(find('Closes https://linear.app/fernbook/issue/NB-104/export-dialog')).toEqual({
      parent: `${PRD}#WI-4`,
      from: 'ticket',
    })
  })

  it('takes the work item whose data-issue has the ticket key of the branch', () => {
    expect(find('No links.', 'dana/nb-104-export-dialog')).toEqual({
      parent: `${PRD}#WI-4`,
      from: 'ticket',
    })
  })

  it('finds no parent with no match', () => {
    expect(find('Bump the PDF library. https://example.com/changelog', 'bump-pdf')).toBeUndefined()
  })
})

describe('the checks of the ladders in tree.json', () => {
  const file = (artifacts: Record<string, Ladder>): TreeFile => ({
    title: 'Knowledge base',
    owner: 'Dana',
    groups: [],
    place: {},
    published: {},
    artifacts,
  })
  const pages = [page(PRD, { workItems: WORK })]

  it('reports a parent that names no page, and a work item that is not on its PRD', () => {
    expect(
      treeErrors(
        pages,
        file({
          'polish/a': ladder({ parent: 'prd/nothing' }),
          'polish/b': ladder({ parent: `${PRD}#WI-9` }),
          'polish/c': ladder({ parent: `${PRD}#WI-3` }),
        }),
      ),
    ).toEqual([
      'artifacts: the parent prd/nothing of polish/a names no page',
      `artifacts: the parent ${PRD}#WI-9 of polish/b names no work item of ${PRD}: it has WI-1 to WI-5`,
    ])
  })

  it('reports a rung URL that is not a claude.ai URL, and two rungs with the same round', () => {
    const l = ladder()
    expect(
      treeErrors(
        pages,
        file({
          'polish/a': { ...l, rungs: [{ ...l.rungs[0]!, url: 'http://example.com/r1' }] },
          'polish/b': { ...l, rungs: [l.rungs[0]!, l.rungs[0]!] },
        }),
      ),
    ).toEqual([
      'artifacts: the url of round 1 of polish/a must be an https://claude.ai/ URL',
      'artifacts: polish/b has round 1 two times or more',
    ])
  })
})
