import { describe, expect, it } from 'vitest'
import { diffLines } from '../../src/polish/diff'
import type { RoundRecord } from '../../src/polish/record'
import { EMOJI, buildPlan } from '../../src/polish/review'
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
      '- 🧹 Simplify: no finding. Checked: The new helpers.',
      '- 📏 Code quality: 2 findings (1 🤝, 1 ⏸️).',
      '- 🔍 Code review: 1 finding (1 ✅).',
      '- 🛡️ Security review: no finding. Checked: The new input paths and the shell calls.',
    ].join('\n')
    expect(plan(rec({ passes })).review.body).toContain(lines)
    const empty = plan(rec({ passes, findings: [], commit: null })).review.body
    expect(empty).toContain('- 📏 Code quality: no finding.')
    expect(empty).toContain('- 🛡️ Security review: no finding. Checked: The new input paths')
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
        body: '🔍 **Code review** · 🟠 Important · level medium\n\nThe retry count does not go back to zero after a success.',
      },
      {
        path: 'src/jobs/queue.ts',
        line: 12,
        side: 'RIGHT',
        body: '📏 **Code quality** · 🟠 Important · level medium · CQ-CC\n\n`nextJob` breaks CQ-CC (14).',
      },
    ])
  })

  it('has one reply for each inline comment: the state as a label, then the text', () => {
    expect(plan().replies).toEqual([
      {
        comment: 0,
        path: 'src/jobs/retry.ts',
        line: 42,
        body: `**✅ Fixed** in [\`3f9c2ab\`](${COMMIT}/3f9c2ab)\n\n\`finish()\` now sets the count to zero. A new test shows the defect.`,
      },
      {
        comment: 1,
        path: 'src/jobs/queue.ts',
        line: 12,
        body: '**🤝 Accepted**\n\neach branch is one job state.',
      },
    ])
  })

  it('gives a not-fixed finding its reason', () => {
    const r = rec()
    r.findings[0] = { ...r.findings[0]!, state: 'not-fixed', reason: 'below the level' }
    delete r.findings[0].sha
    expect(plan(r).replies[0]!.body).toBe('**⏸️ Not fixed**\n\nbelow the level')
  })
})

describe('buildPlan: the body', () => {
  const body = plan().review.body

  it('has the heading, the commit link and the score', () => {
    expect(body).toMatch(/^### 🪚 Polish round 2 of 5 · level medium\n/)
    expect(plan(rec({ rounds: undefined })).review.body).toMatch(/^### 🪚 Polish round 2 · level/)
    expect(body).toContain(
      `Commit: [\`3f9c2ab\`](${COMMIT}/3f9c2ab). Quality score: 71 before, 74 after (up).`,
    )
  })

  it('names each of the four passes, with "no finding" for a pass with none', () => {
    expect(body).toContain(
      '🧹 Simplify: no finding · 📏 Code quality: 2 findings (1 🤝, 1 ⏸️) · 🔍 Code review: 1 finding (1 ✅) · 🛡️ Security review: no finding',
    )
  })

  it('counts the inline findings and the findings that are only in the table', () => {
    expect(body).toContain(
      '2 findings are inline comments on their lines. 1 is only in this table.',
    )
  })

  it('has a table of the findings that are not inline only, so that the body stays short', () => {
    const rows = body.split('\n').filter(l => /^\| \d/.test(l))
    expect(rows).toEqual([
      `| 1 | 📏 Code quality | 🟡 Nit | [\`src/jobs/old.ts:3\`](${BLOB}/src/jobs/old.ts#L3) | The docstring style is not the style of the package. |  | ⏸️ Not fixed: below the level |`,
    ])
    expect(body).not.toContain('The retry count does not go back to zero')
  })

  it('has no table when each finding is inline', () => {
    const r = rec()
    r.findings = r.findings.slice(0, 2)
    const b = plan(r).review.body
    expect(b).not.toContain('| # |')
    expect(b).toContain('2 findings are inline comments on their lines.')
    expect(b).not.toContain('only in this table')
  })

  it('has the gates and the line about the AI agent', () => {
    expect(body).toContain('Gates: `pnpm test` 212 passed, 0 failed. `pnpm typecheck` passed.')
    expect(body).toMatch(/An AI agent wrote this review with the skillsaw `polish-once` skill\.$/)
  })

  it('links a published report, and gives the path of a local one', () => {
    expect(plan(rec({ report: 'https://claude.ai/artifact/abc' })).review.body).toContain(
      'The quality report has the table of the findings, the gates and the notes: https://claude.ai/artifact/abc',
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
    const p = buildPlan(rec(), { lines })
    expect(p.review.body).toContain('| `src/jobs/old.ts:3` |')
    expect(p.replies[0]!.body).toContain('**✅ Fixed** in `3f9c2ab`')
    expect(JSON.stringify(p)).not.toContain('https://')
  })

  it('says when the round has no commit, and when a fix is not committed', () => {
    const r = rec({ commit: null })
    delete r.findings[0]!.sha
    r.findings[0]!.line = undefined
    const b = plan(r).review.body
    expect(b).toContain('No commit: the round changed nothing.')
    expect(b).toContain('| ✅ Fixed in the working tree |')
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

describe('buildPlan: the level', () => {
  const nit = (over: Partial<RoundRecord['findings'][number]> = {}) => ({
    ...(record().findings[2] as RoundRecord['findings'][number]),
    file: 'src/jobs/retry.ts',
    line: 42,
    ...over,
  })

  it('has one emoji map for each pass, severity and state', () => {
    expect(EMOJI.pass['Security review']).toBe('🛡️')
    expect(EMOJI.severity).toEqual({ Critical: '🔴', Important: '🟠', Nit: '🟡' })
    expect(EMOJI.state).toEqual({ fixed: '✅', accepted: '🤝', 'not-fixed': '⏸️' })
    expect(EMOJI.fixable).toBe('🛠️')
  })

  it('shows the level of the round on each comment', () => {
    const r = rec({ level: 'low' })
    expect(plan(r).review.comments.map(c => c.body.split('\n')[0])).toEqual([
      '🔍 **Code review** · 🟠 Important · level low',
      '📏 **Code quality** · 🟠 Important · level low · CQ-CC',
    ])
  })

  it('names the level that fixes a not-fixed finding above the round level', () => {
    expect(plan(rec({ findings: [nit()] })).replies[0]!.body).toBe(
      '**⏸️ Not fixed** · 🛠️ level high fixes it\n\nbelow the level',
    )
    const important = nit({ severity: 'Important' })
    expect(plan(rec({ level: 'low', findings: [important] })).replies[0]!.body).toMatch(
      /^\*\*⏸️ Not fixed\*\* · 🛠️ level medium fixes it\n/,
    )
    // At level high, or for a Critical, no higher level fixes it.
    expect(plan(rec({ level: 'high', findings: [nit()] })).replies[0]!.body).toBe(
      '**⏸️ Not fixed**\n\nbelow the level',
    )
    const critical = nit({ severity: 'Critical' })
    expect(plan(rec({ level: 'low', findings: [critical] })).replies[0]!.body).not.toContain('🛠️')
  })

  it('keeps a remediation of an accepted finding, and drops "None."', () => {
    const accepted = nit({
      state: 'accepted',
      reason: 'the style is old.',
      remediation: 'A ticket.',
    })
    expect(plan(rec({ findings: [accepted] })).replies[0]!.body).toBe(
      '**🤝 Accepted**\n\nthe style is old.\n\nA ticket.',
    )
    const fixed = nit({ state: 'fixed', remediation: 'None.', sha: 'abcdef1' })
    expect(plan(rec({ findings: [fixed] })).replies[0]!.body).toBe(
      `**✅ Fixed** in [\`abcdef1\`](${COMMIT}/abcdef1)`,
    )
    for (const reply of plan().replies) expect(reply.body).not.toContain('None.')
  })

  it('lists the findings that a higher level fixes, with the command at the lowest such level', () => {
    const r = rec()
    r.findings.push(nit({ severity: 'Important' }))
    const b = plan(rec({ level: 'low', findings: r.findings })).review.body
    expect(b).toContain(
      [
        '**🛠️ Fixable at a higher level**',
        '',
        `- 🟡 Nit [\`src/jobs/old.ts:3\`](${BLOB}/src/jobs/old.ts#L3) The docstring style is not the style of the package.`,
        `- 🟠 Important [\`src/jobs/retry.ts:42\`](${BLOB}/src/jobs/retry.ts#L42) The docstring style is not the style of the package.`,
        '',
        'To fix them: `/skillsaw:polish-once level=high`',
      ].join('\n'),
    )
    const onlyImportant = rec({ level: 'low', findings: [nit({ severity: 'Important' })] })
    expect(plan(onlyImportant).review.body).toContain('`/skillsaw:polish-once level=medium`')
    expect(plan(rec({ level: 'high' })).review.body).not.toContain('Fixable at a higher level')
  })

  it('has 20 rows or fewer in the fixable list', () => {
    const findings = Array.from({ length: 23 }, (_, i) => nit({ line: i + 1 }))
    const b = plan(rec({ findings })).review.body
    expect(b.split('\n').filter(l => l.startsWith('- 🟡 Nit'))).toHaveLength(20)
    expect(b).toContain('- 3 more.')
  })
})

describe('buildPlan: a review that posts as the user', () => {
  it('starts the body, each comment and each reply with the skillsaw line', () => {
    const p = buildPlan(rec(), { repo: 'acme/widget', lines, byUser: true })
    for (const text of [
      p.review.body,
      ...p.review.comments.map(c => c.body),
      ...p.replies.map(r => r.body),
    ])
      expect(text).toMatch(/^🪚 skillsaw review\n\n/)
    expect(plan().review.body).not.toContain('skillsaw review\n')
  })
})

describe('buildPlan: a round with a published report', () => {
  const full = rec({
    report: 'https://claude.ai/artifact/abc',
    notes: ['The branch is now on the new head of its parent.'],
    guides: ['REVIEW.md'],
    passes: [{ pass: 'Simplify', checked: 'The new helpers.' }],
    verify: { by: 'a read-only subagent', result: 'corrected', notes: ['One count was false.'] },
    stop: 'The loop stopped after round 3: the round changed nothing.',
  })
  const b = plan(full).review.body

  it('keeps the counts, the report link and the AI line', () => {
    expect(b).toContain(
      '🧹 Simplify: no finding · 📏 Code quality: 2 findings (1 🤝, 1 ⏸️) · 🔍 Code review: 1 finding (1 ✅) · 🛡️ Security review: no finding',
    )
    expect(b).toContain('2 findings are inline comments on their lines. 1 is only in the report.')
    expect(b).toContain(
      'The quality report has the table of the findings, the gates and the notes: https://claude.ai/artifact/abc',
    )
    expect(b).toMatch(/An AI agent wrote this review with the skillsaw `polish-once` skill\.$/)
  })

  it('puts the table, the checks, the notes, the guides, the gates and the verify result in the report only', () => {
    for (const text of ['| # |', 'Checked:', 'The branch is now', 'REVIEW.md', 'Gates:', 'Verify:'])
      expect(b, text).not.toContain(text)
  })

  it('gives the findings that a higher level fixes as one line, with the command', () => {
    expect(b).toContain('🛠️ 1 Nit is fixable at a higher level: `/skillsaw:polish-once level=high`')
    expect(b).not.toContain('**🛠️ Fixable at a higher level**')
  })

  it('keeps the stop line of a loop in the comment', () => {
    expect(b).toContain('The loop stopped after round 3: the round changed nothing.')
    expect(plan(rec({ stop: 'The loop stopped.' })).review.body).toContain('The loop stopped.')
  })
})
