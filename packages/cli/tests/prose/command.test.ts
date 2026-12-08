import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { main } from '../../src/cli'
import { ghTexts, WRITE_TOOL, writtenTexts } from '../../src/prose/hook'

async function run(argv: string[], opts: { stdin?: string; cwd?: string } = {}) {
  const cwd = opts.cwd ?? mkdtempSync(join(tmpdir(), 'skillsaw-'))
  const out: string[] = []
  const err: string[] = []
  const code = await main(argv, {
    cwd,
    out: l => out.push(l),
    err: l => err.push(l),
    stdin: () => opts.stdin ?? '',
  })
  return { code, out, err, cwd }
}

const event = (tool_name: string, tool_input: unknown) =>
  JSON.stringify({ hook_event_name: 'PreToolUse', tool_name, tool_input })

describe('prose check', () => {
  it('prints ok for STE text, and each problem with exit code 1', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    writeFileSync(join(cwd, 'good.md'), 'The command writes one file.\n')
    writeFileSync(join(cwd, 'bad.md'), '# Plan\n\nThe fix is the key, not the cache.\n')
    const r = await run(['prose', 'check', 'good.md', 'bad.md'], { cwd })
    expect(r.code).toBe(1)
    expect(r.out).toEqual([
      'good.md: ok',
      'bad.md: 1 problem',
      '  - line 3: STE-CONTRAST "The fix is the key, not the cache.": say what it is or what to do; write a "Do not" sentence only to stop an error',
    ])
  })

  it('reads the standard input for -', async () => {
    const r = await run(['prose', 'check', '-'], { stdin: 'Leverage the cache.' })
    expect(r.code).toBe(1)
    expect(r.out[0]).toBe('stdin: 1 problem')
  })

  it('reads an HTML page as HTML', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    writeFileSync(
      join(cwd, 'a.html'),
      '<!doctype html><html><body><p id="x">A, not B.</p></body></html>',
    )
    const r = await run(['prose', 'check', 'a.html'], { cwd })
    expect(r.out[1]).toMatch(/^ {2}- #x: STE-CONTRAST/)
  })

  it('gives a usage error for no file and for a missing file', async () => {
    expect((await run(['prose', 'check'])).code).toBe(2)
    expect((await run(['prose', 'check', 'none.md'])).code).toBe(2)
  })
})

describe('prose hook', () => {
  it('stops a tracker write whose text has a problem, with exit code 2 and the problems', async () => {
    const r = await run(['prose', 'hook'], {
      stdin: event('mcp__Linear__save_issue', {
        team: 'ENG',
        title: 'Add a retry to the sync job',
        description: "## In scope\n- It's not a bug, it's a missing retry.",
      }),
    })
    expect(r.code).toBe(2)
    expect(r.err.join('\n')).toMatch(/not ASD-STE100/)
    expect(r.err.join('\n')).toMatch(/line 2: STE-CONTRAST/)
  })

  it('lets STE text, a read and a mail tool go on with exit code 0 and no output', async () => {
    for (const e of [
      event('mcp__Linear__save_issue', { title: 'Add a retry', description: 'The job retries.' }),
      event('mcp__Linear__list_issues', { query: 'a, not b' }),
      event('mcp__Gmail__create_draft', { body: 'A, not B.' }),
    ]) {
      const r = await run(['prose', 'hook'], { stdin: e })
      expect([r.code, r.out, r.err]).toEqual([0, [], []])
    }
  })

  it('lets the call go on when the event is not JSON', async () => {
    expect((await run(['prose', 'hook'], { stdin: 'not json' })).code).toBe(0)
  })

  it('is off when the config says so', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    mkdirSync(join(cwd, '.skillsaw'))
    writeFileSync(join(cwd, '.skillsaw/config.json'), JSON.stringify({ prose: { hook: false } }))
    const r = await run(['prose', 'hook'], {
      cwd,
      stdin: event('mcp__Linear__save_comment', { body: 'A, not B.' }),
    })
    expect(r.code).toBe(0)
  })
})

describe('writtenTexts', () => {
  it('knows the write tools of the trackers and document tools', () => {
    for (const name of [
      'mcp__Linear__save_issue',
      'mcp__Linear__save_comment',
      'mcp__claude_ai_Linear__save_document',
      'mcp__github__create_pull_request',
      'mcp__github__add_issue_comment',
      'mcp__Notion__notion-update-page',
      'mcp__atlassian__create_jira_issue',
      'mcp__github__pull_request_review_write',
      'mcp__github__issue_write',
      'mcp__kiln__kiln_create_issue',
      'mcp__kiln__kiln_comment_issue',
    ])
      expect(WRITE_TOOL.test(name), name).toBe(true)
    for (const name of [
      'mcp__Linear__list_issues',
      'mcp__Linear__get_issue',
      'mcp__claude-artifacts__db_write',
      'mcp__kiln__kiln_ready_issues',
      'mcp__kiln__kiln_issue',
      'mcp__kiln__kiln_take_issue',
      'Bash',
      'Edit',
    ])
      expect(WRITE_TOOL.test(name), name).toBe(false)
  })

  it('takes only the text fields, at any depth', () => {
    expect(
      writtenTexts('mcp__github__create_pull_request_review', {
        owner: 'a, not b',
        body: 'one',
        comments: [{ path: 'x.ts', body: 'two' }],
      }),
    ).toEqual(['one', 'two'])
  })

  it('takes the tracker writes of a Composio call, and no other tool of it', () => {
    expect(
      writtenTexts('mcp__Composio__COMPOSIO_MULTI_EXECUTE_TOOL', {
        tools: [
          { tool_slug: 'LINEAR_CREATE_LINEAR_ISSUE', arguments: { title: 'A', description: 'B' } },
          { tool_slug: 'GMAIL_SEND_EMAIL', arguments: { body: 'C' } },
          { tool_slug: 'COMPOSIO_SEARCH_WEB', arguments: { query: 'D' } },
        ],
      }),
    ).toEqual(['A', 'B'])
  })
})

describe('ghTexts', () => {
  it('reads the title and the body of gh pr create, with each form of quote', () => {
    expect(ghTexts(`gh pr create --title "Add a cache" --body 'It is fast.'`, '/')).toEqual([
      'Add a cache',
      'It is fast.',
    ])
    expect(ghTexts(`gh issue create -t Fix -b "The \\"job\\" stops."`, '/')).toEqual([
      'Fix',
      'The "job" stops.',
    ])
    expect(ghTexts(`gh pr edit 7 --body=New`, '/')).toEqual(['New'])
  })

  it('reads a body from a heredoc in a command substitution', () => {
    const command = [
      `git push && gh pr create --title "Add a cache" --body "$(cat <<'EOF'`,
      '## Summary',
      `It's "fast", not slow.`,
      'EOF',
      ')"',
    ].join('\n')
    expect(ghTexts(command, '/')).toEqual(['Add a cache', `## Summary\nIt's "fast", not slow.`])
  })

  it('reads a body file, and a heredoc on the standard input for --body-file -', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    writeFileSync(join(cwd, 'body.md'), 'From the file.')
    expect(ghTexts('gh pr comment 7 --body-file body.md', cwd)).toEqual(['From the file.'])
    expect(ghTexts("gh pr comment 7 -F - <<'EOF'\nFrom stdin.\nEOF", cwd)).toEqual(['From stdin.'])
  })

  it('reads only the gh commands that write, and stops at the end of the command', () => {
    expect(ghTexts('gh pr view 7 --comments', '/')).toEqual([])
    expect(ghTexts('git commit -m "a, not b"', '/')).toEqual([])
    expect(ghTexts('gh pr review 7 --approve --body "Good." && echo --body "x"', '/')).toEqual([
      'Good.',
    ])
  })

  it('reads the fields of a gh api call that writes to a pull request or an issue', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    const review = { event: 'COMMENT', body: 'Top.', comments: [{ path: 'a.ts', body: 'Inline.' }] }
    writeFileSync(join(cwd, 'review.json'), JSON.stringify(review))
    writeFileSync(join(cwd, 'reply.md'), 'From the file.')
    expect(ghTexts('gh api repos/o/r/pulls/7/reviews --input review.json', cwd)).toEqual([
      'Top.',
      'Inline.',
    ])
    expect(
      ghTexts(
        `gh api -X POST repos/o/r/pulls/7/comments -f body='One.' -f path=a.ts -F line=3`,
        cwd,
      ),
    ).toEqual(['One.'])
    expect(ghTexts('gh api repos/o/r/issues/7/comments -F body=@reply.md', cwd)).toEqual([
      'From the file.',
    ])
    expect(
      ghTexts(`gh api repos/{owner}/{repo}/pulls -f title=Cache -f 'body=Fast.' -f head=b`, cwd),
    ).toEqual(['Cache', 'Fast.'])
    expect(
      ghTexts(`gh api /repos/o/r/pulls/7/reviews --raw-field 'comments[][body]=Two.'`, cwd),
    ).toEqual(['Two.'])
    expect(
      ghTexts(`gh api repos/o/r/pulls/7/reviews --input - <<'EOF'\n{"body":"Stdin."}\nEOF`, cwd),
    ).toEqual(['Stdin.'])
  })

  it('skips a gh api call that reads, or that writes to a different place', () => {
    expect(ghTexts('gh api repos/o/r/pulls/7/comments --jq ".[].body"', '/')).toEqual([])
    expect(ghTexts('gh api -X GET repos/o/r/issues -f body=x', '/')).toEqual([])
    expect(ghTexts(`gh api graphql -f query='a, not b'`, '/')).toEqual([])
    expect(ghTexts(`gh api user/repos -f name=x -f description='a, not b'`, '/')).toEqual([])
  })

  it('stops a gh api review whose text is not STE', async () => {
    const command = `gh api repos/o/r/pulls/7/comments -f body='The retry stops, not the job.'`
    const r = await run(['prose', 'hook'], { stdin: event('Bash', { command }) })
    expect(r.code).toBe(2)
    expect(r.err.join('\n')).toMatch(/STE-CONTRAST "The retry stops, not the job\."/)
  })

  it('stops a Bash call of gh with text that is not STE', async () => {
    const r = await run(['prose', 'hook'], {
      stdin: event('Bash', { command: 'gh pr create --title "Cache" --body "Fast, not slow."' }),
    })
    expect(r.code).toBe(2)
    expect(r.err.join('\n')).toMatch(/STE-CONTRAST "Fast, not slow\."/)
  })
})
