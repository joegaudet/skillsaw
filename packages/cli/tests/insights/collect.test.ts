import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { UsageError } from '../../src/core/command'
import { insightsCommand } from '../../src/commands/insights'
import type { RoundRecord } from '../../src/polish/record'
import { measure } from '../../src/quality/measure'
import { writeReport } from '../../src/quality/report'
import { fakeExec, record } from '../polish/helpers'
import { ladderRepo, reportUrl, treeJson } from '../polish/ladder-fixture'
import { fakeRun, pyRepo } from '../quality/helpers'

const NOW = () => Date.parse('2026-12-06T12:00:00')
const AUTHORS = ['Dana Okafor', 'Ravi Menon', 'Ines Duarte', 'Tomasz Wolny', 'Aiko Mori']

const finding = (n: number) => ({
  pass: 'Code review',
  severity: 'Nit',
  file: 'src/export/dialog.ts',
  line: 50 + n,
  state: 'fixed',
  finding: `A console.log of the job state stays in the dialog (${n}).`,
})

/** A rung on `date`, with one finding, or with no findings list (a rung from before 2026-12). */
const rung = (pr: number, round: number, date: string, author: string, older = false) => ({
  round,
  date,
  author: `${author} (agent)`,
  url: reportUrl(pr, round),
  head: `h${pr}r${round}`,
  health: [70, 72],
  open: {},
  ...(older ? {} : { findings: [finding(round)] }),
})

/**
 * `count` ladders of `rungs` rungs each, by 5 authors. The first `recent` ladders have their rungs
 * in the last 60 days; the others have them in August.
 */
function ladders(count: number, rungs: number, recent = count) {
  return Object.fromEntries(
    Array.from({ length: count }, (_, i) => {
      const pr = 300 + i
      const day = i < recent ? `2026-11-${String(1 + (i % 28)).padStart(2, '0')}` : '2026-08-01'
      return [
        `polish/b-${i}`,
        {
          title: `Branch ${i}`,
          branch: `b-${i}`,
          pr,
          prUrl: `https://github.com/fernbook/notebooks/pull/${pr}`,
          state: 'open',
          rungs: Array.from({ length: rungs }, (_, r) => rung(pr, r + 1, day, AUTHORS[i % 5]!)),
        },
      ]
    }),
  )
}

async function repo(artifacts: Record<string, unknown>, insights?: Record<string, unknown>) {
  const root = await ladderRepo()
  return seed(root, artifacts, insights)
}

function seed(root: string, artifacts: Record<string, unknown>, insights?: unknown) {
  const file = join(root, 'docs/tree.json')
  const tree = { ...treeJson(root), artifacts, ...(insights ? { insights } : {}) }
  writeFileSync(file, JSON.stringify(tree, null, 2) + '\n')
  return root
}

async function run(root: string, argv: string[]) {
  const out: string[] = []
  const err: string[] = []
  const io = { cwd: root, out: (l: string) => out.push(l), err: (l: string) => err.push(l) }
  const fake = fakeExec(() => undefined)
  let code: number
  try {
    code = await insightsCommand(fake.exec, { now: NOW }).run(argv, io)
  } catch (e) {
    if (!(e instanceof UsageError)) throw e
    err.push(`error: ${e.message}`)
    code = 2
  }
  return { code, out: out.join('\n'), err: err.join('\n'), calls: fake.calls }
}

const json = async (root: string, ...argv: string[]) => {
  const r = await run(root, ['collect', '--json', ...argv])
  expect(r.code).toBe(0)
  return JSON.parse(r.out) as {
    since: string
    ladders: number
    rungs: number
    findings: Record<string, unknown>[]
    insights: Record<string, string>
    unread: Record<string, unknown>[]
  }
}

describe('insights collect', () => {
  it('gives each finding of the rungs of the last 60 days, with its ladder, PR, branch, round, date and state, and no author (FR-2)', async () => {
    const root = await repo(ladders(12, 2, 9))
    const c = await json(root, '--days', '60')
    expect(c.since).toBe('2026-10-07')
    expect(c.ladders).toBe(9)
    expect(c.rungs).toBe(18)
    expect(c.findings).toHaveLength(18)
    expect(c.findings[0]).toEqual({
      ladder: 'polish/b-0',
      pr: 300,
      branch: 'b-0',
      round: 1,
      date: '2026-11-01',
      head: 'h300r1',
      before: null,
      index: 0,
      pass: 'Code review',
      severity: 'Nit',
      file: 'src/export/dialog.ts',
      line: 51,
      state: 'fixed',
      finding: 'A console.log of the job state stays in the dialog (1).',
    })
    expect(c.findings[1]).toMatchObject({ ladder: 'polish/b-0', round: 2, before: 'h300r1' })
    expect(c.findings.every(f => !('author' in f))).toBe(true)
    expect(c.unread).toEqual([])
  })

  it('takes 60 days when --days is absent, and refuses a --days that is not a whole number', async () => {
    const root = await repo(ladders(3, 1))
    expect((await json(root)).since).toBe('2026-10-07')
    const r = await run(root, ['collect', '--days', 'ten'])
    expect(r.code).toBe(2)
    expect(r.err).toContain('--days')
  })

  it('skips the ladders of insights branches', async () => {
    const all = ladders(2, 1)
    all['polish/b-1']!.branch = 'insights/console-log-in-src'
    const c = await json(await repo(all))
    expect(c.findings.map(f => f.ladder)).toEqual(['polish/b-0'])
    expect(c.ladders).toBe(1)
  })

  it('gives the state of each insight group by its id', async () => {
    const insights = {
      'dialog-focus-return': {
        title: 'Focus does not go back',
        kind: 'check',
        state: 'measured',
        dates: { measured: '2026-12-01' },
        evidence: [],
      },
    }
    const c = await json(await repo(ladders(1, 1), insights))
    expect(c.insights).toEqual({ 'dialog-focus-return': 'measured' })
  })

  it('puts an older rung with a claude.ai link only into unread, and exits with 0 (FR-2)', async () => {
    const all = ladders(1, 1)
    all['polish/b-0']!.rungs = [rung(300, 1, '2026-11-01', 'Dana Okafor', true)]
    const r = await run(await repo(all), ['collect', '--json'])
    expect(r.code).toBe(0)
    expect(JSON.parse(r.out).unread).toEqual([
      {
        ladder: 'polish/b-0',
        round: 1,
        reason: 'The report is an artifact, and the rung has no findings',
      },
    ])
  })

  it('reads the findings of an older rung from its report page in the quality folder (FR-2)', async () => {
    const root = await ladderRepo({}, pyRepo())
    const m = measure(root, { base: 'main', run: fakeRun(root) })
    const { summary } = writeReport(root, m, undefined, {
      now: new Date('2026-12-02T10:00:00Z'),
      owner: 'Dana Okafor',
      run: fakeRun(root),
      round: record() as RoundRecord,
    })
    const key = summary.at(-1)!.match(/quality\/\S+/)![0]
    const all = ladders(1, 1)
    all['polish/b-0']!.rungs = [{ ...rung(300, 2, '2026-12-02', 'Dana Okafor', true), url: key }]
    seed(root, all)
    const c = await json(root)
    expect(c.unread).toEqual([])
    // The rows of the page are in the order of sortFindings: Important fixed, Important accepted, Nit.
    expect(
      c.findings.map(({ index, id, file, line, state, finding }) => ({
        index,
        id,
        file,
        line,
        state,
        finding,
      })),
    ).toEqual([
      {
        index: 0,
        id: undefined,
        file: 'src/jobs/retry.ts',
        line: 42,
        state: 'fixed',
        finding: 'The retry count does not go back to zero after a success.',
      },
      {
        index: 1,
        id: 'CQ-CC',
        file: 'src/jobs/queue.ts',
        line: 12,
        state: 'accepted',
        finding: 'nextJob breaks CQ-CC (14).',
      },
      {
        index: 2,
        id: undefined,
        file: 'src/jobs/old.ts',
        line: 3,
        state: 'not-fixed',
        finding: 'The docstring style is not the style of the package.',
      },
    ])
    expect(c.findings[0]).toMatchObject({ pass: 'Code review', severity: 'Important' })
  })

  it('prints one line for each finding and each unread rung in text mode', async () => {
    const all = ladders(1, 2)
    all['polish/b-0']!.rungs[1] = rung(300, 2, '2026-11-02', 'Dana Okafor', true)
    const r = await run(await repo(all), ['collect'])
    expect(r.code).toBe(0)
    expect(r.out.split('\n')).toEqual([
      'since 2026-10-07: 1 findings in 2 rungs of 1 ladders, 1 unread',
      'polish/b-0 #300 round 1 finding 0: fixed Nit src/export/dialog.ts:51 A console.log of the job state stays in the dialog (1).',
      'unread polish/b-0 round 2: The report is an artifact, and the rung has no findings',
    ])
  })

  it('exits with 1 when there is no tree.json', async () => {
    const root = await ladderRepo()
    rmSync(join(root, 'docs/tree.json'), { force: true })
    const r = await run(root, ['collect'])
    expect(r.code).toBe(1)
    expect(r.err).toContain('tree.json')
  })

  it('gives no author name or login, with findings from 5 authors (NFR-3)', async () => {
    const root = await repo(ladders(10, 2))
    const text = (await run(root, ['collect'])).out + (await run(root, ['collect', '--json'])).out
    for (const a of AUTHORS) expect(text).not.toContain(a)
    expect(text).not.toContain('author')
  })

  it('reads 100 ladders and 400 rungs 10 times, in 2 seconds or less each, with no network call (NFR-1)', async () => {
    const root = await repo(ladders(100, 4))
    const fetch = globalThis.fetch
    globalThis.fetch = () => {
      throw new Error('collect made a network call')
    }
    try {
      for (let n = 0; n < 10; n++) {
        const start = performance.now()
        const r = await run(root, ['collect', '--json'])
        expect(performance.now() - start).toBeLessThanOrEqual(2000)
        expect(r.code).toBe(0)
        expect(r.calls).toEqual([])
        expect(JSON.parse(r.out).rungs).toBe(400)
      }
    } finally {
      globalThis.fetch = fetch
    }
  }, 30_000)
})
