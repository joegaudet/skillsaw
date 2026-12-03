import { describe, expect, it } from 'vitest'
import { diffLines } from '../../src/polish/diff'
import type { RoundRecord } from '../../src/polish/record'
import { buildPlan } from '../../src/polish/review'
import { DIFF, HEAD, record } from './helpers'

const rec = (over: Partial<RoundRecord> = {}) => ({ ...(record() as RoundRecord), ...over })
const lines = diffLines(DIFF)
const plan = (r = rec(), repo = 'acme/widget') => buildPlan(r, { repo, lines })
const BLOB = `https://github.com/acme/widget/blob/${HEAD}`
const COMMIT = 'https://github.com/acme/widget/commit'

describe('buildPlan: the review', () => {
  it('shows each pass with its count and what it checked, also with no finding', () => {
    const passes = [
      { pass: 'Simplify', checked: 'The new helpers.' },
      { pass: 'Security review', checked: 'The new input paths and the shell calls.' },
    ] as RoundRecord['passes']
    const lines = [
      '- Simplify: no finding. Checked: The new helpers.',
      '- Code quality: 2 findings.',
      '- Code review: 1 finding.',
      '- Security review: no finding. Checked: The new input paths and the shell calls.',
    ].join('\n')
    expect(plan(rec({ passes })).review.body).toContain(lines)
    const empty = plan(rec({ passes, findings: [], commit: null })).review.body
    expect(empty).toContain('- Code quality: no finding.')
    expect(empty).toContain('- Security review: no finding. Checked: The new input paths')
  })

  it('has one verify line before the AI line when the record has a verify result', () => {
    const body = (verify: RoundRecord['verify']) => plan(rec({ verify })).review.body
    expect(body({ by: 'a read-only subagent', result: 'confirmed' })).toContain(
      'Verify: a read-only subagent confirmed each fix, reason and remediation.\n\nAn AI agent',
    )
    expect(
      body({
        by: 'a read-only subagent',
        result: 'corrected',
        notes: ['Two sentences were false.'],
      }),
    ).toContain(
      'Verify: a read-only subagent found errors, and the round corrected them. Two sentences were false.',
    )
    expect(plan().review.body).not.toContain('Verify:')
  })

  it('is a COMMENT review on the head commit', () => {
    expect(plan().review).toMatchObject({ commit_id: HEAD, event: 'COMMENT' })
  })

  it('has one inline comment for each finding on a line of a hunk, on the new side', () => {
    expect(plan().review.comments).toEqual([
      {
        path: 'src/jobs/retry.ts',
        line: 42,
        side: 'RIGHT',
        body: '**Code review** · Important\n\nThe retry count does not go back to zero after a success.',
      },
      {
        path: 'src/jobs/queue.ts',
        line: 12,
        side: 'RIGHT',
        body: '**Code quality** · Important · CQ-CC\n\n`nextJob` breaks CQ-CC (14).',
      },
    ])
  })

  it('has one reply for each inline comment, with the remediation and the state', () => {
    expect(plan().replies).toEqual([
      {
        comment: 0,
        path: 'src/jobs/retry.ts',
        line: 42,
        resolve: true,
        body: `\`finish()\` now sets the count to zero. A new test shows the defect.\n\nFixed in [\`3f9c2ab\`](${COMMIT}/3f9c2ab).`,
      },
      {
        comment: 1,
        path: 'src/jobs/queue.ts',
        line: 12,
        resolve: true,
        body: 'None.\n\nAccepted: each branch is one job state.',
      },
    ])
  })

  it('keeps a not-fixed thread open', () => {
    const r = rec()
    r.findings[0] = { ...r.findings[0]!, state: 'not-fixed', reason: 'below the level' }
    delete r.findings[0].sha
    expect(plan(r).replies[0]).toMatchObject({ resolve: false })
    expect(plan(r).replies[0]!.body).toMatch(/Not fixed: below the level$/)
  })
})

describe('buildPlan: the body', () => {
  const body = plan().review.body

  it('has the heading, the commit link and the score', () => {
    expect(body).toMatch(/^### Polish round 2 of 5 \(level: medium\)\n/)
    expect(body).toContain(
      `Commit: [\`3f9c2ab\`](${COMMIT}/3f9c2ab). Quality score: 71 before, 74 after (up).`,
    )
  })

  it('names each of the four passes, with "no finding" for a pass with none', () => {
    expect(body).toContain(
      'Simplify: no finding. Code quality: 2 findings. Code review: 1 finding. Security review: no finding.',
    )
  })

  it('counts the inline findings and the findings that are only in the table', () => {
    expect(body).toContain(
      '2 findings are inline comments on their lines. 1 is only in this table.',
    )
  })

  it('has a table sorted by severity, with permalinks and fix links', () => {
    const rows = body.split('\n').filter(l => /^\| \d/.test(l))
    expect(rows).toEqual([
      `| 1 | Code review | Important | [\`src/jobs/retry.ts:42\`](${BLOB}/src/jobs/retry.ts#L42) | The retry count does not go back to zero after a success. | \`finish()\` now sets the count to zero. A new test shows the defect. | Fixed in [\`3f9c2ab\`](${COMMIT}/3f9c2ab) |`,
      `| 2 | Code quality | Important | [\`src/jobs/queue.ts:12\`](${BLOB}/src/jobs/queue.ts#L12) | CQ-CC: \`nextJob\` breaks CQ-CC (14). | None. | Accepted: each branch is one job state. |`,
      `| 3 | Code quality | Nit | [\`src/jobs/old.ts:3\`](${BLOB}/src/jobs/old.ts#L3) | The docstring style is not the style of the package. | None. | Not fixed: below the level |`,
    ])
  })

  it('has the gates and the line about the AI agent', () => {
    expect(body).toContain('Gates: `pnpm test` 212 passed, 0 failed. `pnpm typecheck` passed.')
    expect(body).toMatch(/An AI agent wrote this review with the skillsaw `polish-once` skill\.$/)
  })

  it('links a published report, and gives the path of a local one', () => {
    expect(plan(rec({ report: 'https://claude.ai/artifact/abc' })).review.body).toContain(
      'The quality report: https://claude.ai/artifact/abc',
    )
    expect(plan(rec({ report: 'docs/quality/2026-12-02-x/index.html' })).review.body).toContain(
      'The quality report: `docs/quality/2026-12-02-x/index.html`',
    )
  })

  it('puts the notes before the gates', () => {
    const b = plan(rec({ notes: ['The loop stopped after round 3: the round changed nothing.'] }))
      .review.body
    expect(b.indexOf('The loop stopped')).toBeGreaterThan(0)
    expect(b.indexOf('The loop stopped')).toBeLessThan(b.indexOf('Gates:'))
  })

  it('links the file of a finding with no line, and escapes a pipe in a cell', () => {
    const r = rec()
    r.findings = [{ ...r.findings[0]!, line: undefined, finding: 'a | b' }]
    const b = plan(r).review.body
    expect(b).toContain(`[\`src/jobs/retry.ts\`](${BLOB}/src/jobs/retry.ts) | a \\| b |`)
    expect(plan(r).review.comments).toEqual([])
  })

  it('writes plain locations and SHAs when the repo is not known', () => {
    const b = buildPlan(rec(), { lines }).review.body
    expect(b).toContain('| `src/jobs/retry.ts:42` |')
    expect(b).toContain('Fixed in `3f9c2ab` |')
    expect(b).not.toContain('https://')
  })

  it('says when the round has no commit, and when a fix is not committed', () => {
    const r = rec({ commit: null })
    delete r.findings[0]!.sha
    const b = plan(r).review.body
    expect(b).toContain('No commit: the round changed nothing.')
    expect(b).toContain('| Fixed, not committed |')
  })

  it('has 20 rows or fewer, and counts the rest for each severity', () => {
    const r = rec()
    const nit = r.findings[2]!
    r.findings = Array.from({ length: 23 }, (_, i) => ({ ...nit, line: i + 1 }))
    const b = plan(r).review.body
    expect(b.split('\n').filter(l => /^\| \d/.test(l))).toHaveLength(20)
    expect(b).toContain('3 more findings are not in the table: 3 Nit.')
  })

  it('says that the four passes found nothing', () => {
    const b = plan(rec({ commit: null, findings: [], score: { before: 74, after: 74 } })).review
      .body
    expect(b).toContain('The four passes found nothing, and the round changed no file.')
    expect(b).toContain('Quality score: 74 before, 74 after (same).')
    expect(b).not.toContain('| # |')
  })
})
