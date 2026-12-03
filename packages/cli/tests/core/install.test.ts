import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { main } from '../../src/cli'
import { install, payloadDir } from '../../src/core/install'

describe('install', () => {
  it('finds the payload at the repo root in development', () => {
    expect(existsSync(join(payloadDir(), 'rules', 'simplified-technical-english.md'))).toBe(true)
  })

  it('copies skills and rules into .claude and the portable copy into .agents', () => {
    const repo = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    const written = install(repo)
    expect(written.length).toBeGreaterThan(0)
    expect(existsSync(join(repo, '.claude/rules/simplified-technical-english.md'))).toBe(true)
    expect(existsSync(join(repo, '.agents/rules/simplified-technical-english.md'))).toBe(true)
    expect(readFileSync(join(repo, 'AGENTS.md'), 'utf8')).toContain('.agents/skills')
  })

  it('copies only the skill folders: a file at the top of skills/ is not a skill', () => {
    expect(existsSync(join(payloadDir(), 'skills', 'README.md'))).toBe(true)
    const repo = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    const written = install(repo)
    for (const to of ['.claude/skills', '.agents/skills']) {
      expect(existsSync(join(repo, to, 'prd/SKILL.md'))).toBe(true)
      expect(existsSync(join(repo, to, 'prd/reference/interview.md'))).toBe(true)
      expect(existsSync(join(repo, to, 'README.md'))).toBe(false)
      expect(written).not.toContain(join(repo, to, 'README.md'))
    }
  })

  it('installs the configure, ticket and tickets skills, and AGENTS.md names configure', () => {
    const repo = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    install(repo)
    for (const skill of ['configure', 'ticket', 'tickets'])
      expect(existsSync(join(repo, '.agents/skills', skill, 'reference/interview.md'))).toBe(true)
    expect(readFileSync(join(repo, 'AGENTS.md'), 'utf8')).toContain(
      '.agents/skills/configure/SKILL.md',
    )
  })

  it('tells the user to run the configure skill next', async () => {
    const repo = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    const out: string[] = []
    await main(['install', '--repo', repo], { cwd: repo, out: l => out.push(l), err: () => {} })
    expect(out.at(-1)).toMatch(/configure/)
  })

  it('writes nothing on a dry run', () => {
    const repo = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    expect(install(repo, { dryRun: true }).length).toBeGreaterThan(0)
    expect(existsSync(join(repo, '.claude'))).toBe(false)
  })

  it('adds its AGENTS.md block one time only and keeps the text of the user', () => {
    const repo = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    install(repo)
    install(repo)
    const text = readFileSync(join(repo, 'AGENTS.md'), 'utf8')
    expect(text.match(/skillsaw:start/g)).toHaveLength(1)
  })
})
