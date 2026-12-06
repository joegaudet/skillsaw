import { cpSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { main } from '../../src/cli'
import type { IO } from '../../src/core/command'
import { parse, type Node } from '../../src/core/html'
import {
  INSIGHTS,
  PRD_DIR,
  ladderRepo,
  reportUrl,
  seedInsights,
  seedLadders,
} from '../polish/ladder-fixture'

// The Coder insights pane, its side tree group, its What's new rows and the insights key of
// links.json (program WI-7: FR-10 and FR-11 of the ladders, insights and tracker PRD).

const PANE = 'p-coder-insights'
const flat = (n: Node | undefined) => (n?.text() ?? '').split(/\s+/).filter(Boolean).join(' ')
const kb = (root: string) => parse(readFileSync(join(root, 'docs/index.html'), 'utf8'))
const links = (root: string) =>
  JSON.parse(readFileSync(join(root, 'docs/links.json'), 'utf8')) as Record<string, unknown>
const navOf = (doc: Node) =>
  JSON.parse(doc.findAll('script', 'sk-nav')[0]!.text()) as {
    groups: {
      title: string
      projects: {
        title: string
        href: string
        docs: { key: string; label: string; title: string; href: string }[]
      }[]
    }[]
  }

async function run(root: string, ...argv: string[]) {
  const out: string[] = []
  const io: IO = { cwd: root, out: l => out.push(l), err: l => out.push(l) }
  const code = await main(argv, io)
  return { code, out: out.join('\n') }
}

afterEach(() => vi.useRealTimers())

describe('the Coder insights pane', () => {
  it('has a block for each of the 4 groups, with its kind, state tag, evidence and PR (FR-10)', async () => {
    const root = await ladderRepo()
    await seedInsights(root)
    const pane = kb(root).byId(PANE)!
    expect(flat(pane.findAll('h2')[0])).toBe('Findings that come back')
    const blocks = pane.findAll('div', 'kb-ins')
    const head = (b: Node) => b.findAll('p', 'kb-ins-h')[0]!
    expect(
      blocks.map(b => [
        flat(head(b).findAll('span', 'kb-ins-kind')[0]),
        flat(head(b)),
        flat(head(b).findAll('span', 'tag')[0]),
      ]),
    ).toEqual([
      ['Check', 'Check console.log in product code Draft PR · #241', 'Draft PR · #241'],
      [
        'Rule',
        'Rule Focus does not go back to the button after a dialog closes Measured · 3 → 1 of 10 (−67%)',
        'Measured · 3 → 1 of 10 (−67%)',
      ],
      ['Guide', 'Guide A state label function breaks CQ-CC Listed', 'Listed'],
      ['Skill', 'Skill A doc comment above the wrong function Dismissed', 'Dismissed'],
    ])
    // The PR link of a group with a pull request.
    expect(head(blocks[0]!).findAll('a')[0]!.attrs.href).toBe(
      'https://github.com/fernbook/notebooks/pull/241',
    )
    expect(head(blocks[2]!).findAll('a')).toHaveLength(0)
    // One link for each rung of the evidence: two findings of one rung give one link.
    const evidence = (b: Node) =>
      b
        .findAll('p', 'kb-ins-ev')[0]!
        .findAll('a')
        .map(a => [flat(a), a.attrs.href])
    expect(evidence(blocks[0]!)).toEqual([
      ['#219 R1', reportUrl(219, 1)],
      ['#224 R1', reportUrl(224, 1)],
      ['#226 R1', reportUrl(226, 1)],
    ])
    expect(evidence(blocks[1]!).map(([t]) => t)).toEqual(['#212 R2', '#215 R1', '#219 R2'])
    expect(flat(blocks[1]!)).toContain(
      'Recurrence: 3 of the 10 polished PRs before, 1 of the 10 after (−67%)',
    )
    expect(flat(blocks[1]!)).toContain('Merged in #210 on 2026-11-02.')
    expect(flat(blocks[3]!)).toContain(
      'Dismissed on 2026-11-20: Polish fixes it at level high. A skill costs more than it saves.',
    )
    expect(blocks.map(b => b.attrs['data-status'])).toEqual(['up', 'up', undefined, 'down'])
  })

  it('links a PR only when its URL is https (FR-10)', async () => {
    const root = await ladderRepo()
    const bad = { ...INSIGHTS['console-log-in-src'], prUrl: 'javascript:alert(1)' }
    await seedInsights(root, { ...INSIGHTS, 'console-log-in-src': bad })
    const block = kb(root).byId(PANE)!.findAll('div', 'kb-ins')[0]!
    expect(block.findAll('p', 'kb-ins-h')[0]!.findAll('a')).toHaveLength(0)
    expect(readFileSync(join(root, 'docs/index.html'), 'utf8')).not.toContain('href="javascript:')
  })

  it('is not there, and the side tree has no Coder insights group, with no insights section (FR-10)', async () => {
    const root = await ladderRepo()
    await seedLadders(root)
    expect(kb(root).byId(PANE)).toBeUndefined()
    expect(navOf(kb(root)).groups.map(g => g.title)).not.toContain('Coder insights')
    await seedInsights(root, {})
    expect(kb(root).byId(PANE)).toBeUndefined()
    expect(navOf(kb(root)).groups.map(g => g.title)).not.toContain('Coder insights')
  })
})

describe('the side tree', () => {
  it('has the group Coder insights after Maintenance, only in the knowledge base (FR-10)', async () => {
    const root = await ladderRepo()
    await seedInsights(root)
    const nav = navOf(kb(root))
    expect(nav.groups.map(g => g.title).slice(-2)).toEqual(['Maintenance', 'Coder insights'])
    expect(nav.groups.at(-1)).toEqual({
      title: 'Coder insights',
      projects: [
        {
          title: 'Findings that come back',
          href: `#${PANE}`,
          docs: [
            {
              key: 'insights/console-log-in-src',
              label: 'Check',
              title: 'console.log in product code',
              href: `#${PANE}`,
            },
            {
              key: 'insights/dialog-focus-return',
              label: 'Rule',
              title: 'Focus does not go back to the button after a dialog closes',
              href: `#${PANE}`,
            },
            {
              key: 'insights/state-label-cq-cc',
              label: 'Guide',
              title: 'A state label function breaks CQ-CC',
              href: `#${PANE}`,
            },
          ],
        },
      ],
    })
    const prd = parse(readFileSync(join(root, PRD_DIR, 'index.html'), 'utf8'))
    expect(JSON.stringify(navOf(prd))).not.toContain('insights/')
  })

  it('makes only the knowledge base stale after a change of a group (FR-10)', async () => {
    const root = await ladderRepo()
    await seedInsights(root)
    for (let pass = 0; pass < 3; pass++) {
      const out = (await run(root, 'tree', 'stale')).out
      if (out === 'none') break
      for (const key of out.split('\n').map(l => l.split(/\s+/)[0]!))
        await run(
          root,
          'tree',
          'publish-record',
          key,
          '--url',
          `https://claude.ai/artifact/${key.replace(/\W+/g, '-')}`,
        )
    }
    expect((await run(root, 'tree', 'stale')).out).toBe('none')
    const listed = INSIGHTS['state-label-cq-cc']
    await seedInsights(root, {
      ...INSIGHTS,
      'state-label-cq-cc': {
        ...listed,
        state: 'open',
        dates: { ...listed.dates, open: '2026-12-06' },
      },
    })
    expect((await run(root, 'tree', 'stale')).out).toBe('tree  docs/index.html')
  })
})

describe("What's new", () => {
  it('has one row for each change of state of a group, which links the pane (FR-10)', async () => {
    const root = await ladderRepo()
    await seedInsights(root)
    const table = kb(root).byId('whats-new')!
    const rows = table.findAll('tr').map(tr => tr.findAll('td').map(flat))
    const ins = rows.filter(r => r[3]?.startsWith('Coder insights:'))
    // The window is the 30 days up to 2026-12-05: 6 of the 9 dates of the groups.
    expect(ins).toEqual([
      [
        '2026-12-05',
        'console.log in product code',
        '',
        'Coder insights: draft PR #241 opened, a check.',
      ],
      [
        '2026-12-04',
        'Focus does not go back to the button after a dialog closes',
        '',
        'Coder insights: measured. Recurrence 3 → 1 of 10 (−67%).',
      ],
      [
        '2026-12-03',
        'A state label function breaks CQ-CC',
        '',
        'Coder insights: listed, a review guide.',
      ],
      ['2026-11-30', 'console.log in product code', '', 'Coder insights: listed, a check.'],
      [
        '2026-11-20',
        'A doc comment above the wrong function',
        '',
        'Coder insights: dismissed. Polish fixes it at level high. A skill costs more than it saves.',
      ],
      [
        '2026-11-15',
        'A doc comment above the wrong function',
        '',
        'Coder insights: listed, a skill.',
      ],
    ])
    const link = table.findAll('a').find(a => flat(a) === 'console.log in product code')!
    expect(link.attrs.href).toBe(`#${PANE}`)
  })
})

describe('the build', () => {
  it('writes the same files on two different days, with the insights (FR-10)', async () => {
    const root = await ladderRepo()
    await seedInsights(root)
    const copy = mkdtempSync(join(tmpdir(), 'skillsaw-insights-copy-'))
    cpSync(join(root, 'docs'), copy, { recursive: true })
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-03-15T08:00:00Z'))
    await run(root, 'tree', 'build')
    const files = (dir: string): string[] =>
      readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(e => e.isFile())
        .map(e => join(e.parentPath, e.name).slice(dir.length))
        .sort()
    expect(files(join(root, 'docs'))).toEqual(files(copy))
    for (const f of files(copy))
      expect(readFileSync(join(root, 'docs', f), 'utf8'), f).toBe(
        readFileSync(join(copy, f), 'utf8'),
      )
  })

  it('gives the count of the insights in both output lines, and none with no group (FR-11)', async () => {
    const root = await ladderRepo()
    await seedLadders(root)
    let r = await run(root, 'tree', 'build')
    expect(r.out).not.toContain('insight')
    const file = join(root, 'docs/tree.json')
    const tree = JSON.parse(readFileSync(file, 'utf8'))
    const { writeFileSync } = await import('node:fs')
    writeFileSync(file, JSON.stringify({ ...tree, insights: INSIGHTS }, null, 2))
    r = await run(root, 'tree', 'build')
    const lines = r.out.split('\n')
    expect(lines[0]).toMatch(/^docs\/index\.html: \d+ pages? in \d+ groups?, 4 insights$/)
    expect(lines[1]).toMatch(/^docs\/links\.json: .*, 4 insights$/)
  })
})

describe('links.json', () => {
  it('has the insights of the 4 groups, version 2 and https links only (FR-11)', async () => {
    const root = await ladderRepo()
    await seedInsights(root)
    const file = links(root)
    expect(file.version).toBe(2)
    expect(file.insights).toEqual({
      'console-log-in-src': {
        title: 'console.log in product code',
        kind: 'check',
        state: 'open',
        pr: 'https://github.com/fernbook/notebooks/pull/241',
        evidence: [219, 224, 226],
        recurrence: { before: [3, 5], after: [] },
      },
      'dialog-focus-return': {
        title: 'Focus does not go back to the button after a dialog closes',
        kind: 'rule',
        state: 'measured',
        pr: 'https://github.com/fernbook/notebooks/pull/210',
        evidence: [212, 215, 219],
        recurrence: { before: [3, 10], after: [1, 10] },
      },
      'doc-comment-wrong-function': {
        title: 'A doc comment above the wrong function',
        kind: 'skill',
        state: 'dismissed',
        evidence: [212, 215],
      },
      'state-label-cq-cc': {
        title: 'A state label function breaks CQ-CC',
        kind: 'review-guide',
        state: 'listed',
        evidence: [215, 224, 226],
      },
    })
    const bad = { ...INSIGHTS['console-log-in-src'], prUrl: 'http://example.com/pull/241' }
    await seedInsights(root, { ...INSIGHTS, 'console-log-in-src': bad })
    const insights = links(root).insights as Record<string, { pr?: string }>
    expect(insights['console-log-in-src']).not.toHaveProperty('pr')
    expect(Object.values(insights).every(g => !g.pr || g.pr.startsWith('https://'))).toBe(true)
  })

  it('has no insights key with no insights section (FR-11)', async () => {
    const root = await ladderRepo()
    await seedInsights(root, {})
    expect(links(root)).not.toHaveProperty('insights')
  })
})
