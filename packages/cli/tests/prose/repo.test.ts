// The skills and rules show the agent how to write. They must pass the check that they ask for.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { WRITE_TOOL } from '../../src/prose/hook'
import { formatProblem, lintText } from '../../src/prose/prose'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..')
// Copies of the Switchyard skills and rule (scripts/sync-switchyard.mjs). They are not edited here.
const SYNCED = /(?:skills|rules)\/switchyard/

function markdown(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (SYNCED.test(path)) return []
    if (statSync(path).isDirectory()) return markdown(path)
    return name.endsWith('.md') ? [path] : []
  })
}

describe('the skills and rules of this repo', () => {
  it('pass prose check', () => {
    const problems = [...markdown(join(ROOT, 'skills')), ...markdown(join(ROOT, 'rules'))].flatMap(
      file =>
        lintText(readFileSync(file, 'utf8'), file).map(
          p => `${relative(ROOT, file)} ${formatProblem(p)}`,
        ),
    )
    expect(problems).toEqual([])
  })

  it('have a plugin hook that matches the write tools of the prose hook', () => {
    const hooks = JSON.parse(readFileSync(join(ROOT, 'hooks/hooks.json'), 'utf8'))
    const matcher = new RegExp(`^(?:${hooks.hooks.PreToolUse[0].matcher})$`)
    for (const name of [
      'mcp__Linear__save_issue',
      'mcp__Notion__notion-update-page',
      'mcp__github__add_issue_comment',
      'mcp__Composio__COMPOSIO_MULTI_EXECUTE_TOOL',
      'mcp__Linear__list_issues',
      'Bash',
    ])
      expect(matcher.test(name), name).toBe(
        WRITE_TOOL.test(name) || name.endsWith('COMPOSIO_MULTI_EXECUTE_TOOL'),
      )
  })
})
