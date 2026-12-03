import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { UsageError } from '../../src/core/command'
import { readRecord } from '../../src/polish/record'
import { HEAD, record } from './helpers'

function write(data: unknown): string {
  const path = join(mkdtempSync(join(tmpdir(), 'polish-')), 'round.json')
  writeFileSync(path, typeof data === 'string' ? data : JSON.stringify(data))
  return path
}

const finding = (over: Record<string, unknown> = {}) => ({ ...record().findings[0], ...over })
const fails = (data: unknown) => () => readRecord(write(data))

describe('readRecord', () => {
  it('reads a complete record', () => {
    const r = readRecord(write(record()))
    expect(r.head).toBe(HEAD)
    expect(r.findings).toHaveLength(3)
    expect(r.findings[0]).toMatchObject({ pass: 'Code review', line: 42, sha: '3f9c2ab' })
  })

  it('refuses a file that is not JSON, with one message', () => {
    expect(fails('{')).toThrow(UsageError)
    expect(fails('{')).toThrow(/cannot read the round record file .*round\.json/)
  })

  it('refuses a record with no head SHA, a bad level or no findings list', () => {
    expect(fails({ ...record(), head: 'abc' })).toThrow(/"head" must be the full SHA/)
    expect(fails({ ...record(), level: 'max' })).toThrow(/"level" must be one of low, medium, high/)
    expect(fails({ ...record(), findings: undefined })).toThrow(/"findings" must be a list/)
    expect(fails({ ...record(), round: 0 })).toThrow(/"round" must be a number, 1 or more/)
    expect(fails({ ...record(), commit: 'zzz' })).toThrow(/"commit" must be a commit SHA or null/)
  })

  it('names the finding and the field that is wrong', () => {
    const bad = (f: Record<string, unknown>) => fails({ ...record(), findings: [finding(f)] })
    expect(bad({ pass: 'Lint' })).toThrow(
      /round\.json: finding 1 \(src\/jobs\/retry\.ts\): "pass" must be one of Simplify, Code quality, Code review, Security review/,
    )
    expect(bad({ severity: 'Good' })).toThrow(/"severity" must be one of Critical, Important, Nit/)
    expect(bad({ state: 'done' })).toThrow(/"state" must be one of fixed, accepted, not-fixed/)
    expect(bad({ file: '../x.ts' })).toThrow(/"file" must be a path inside the repo/)
    expect(bad({ line: 0 })).toThrow(/"line" must be a line number/)
    expect(bad({ finding: '' })).toThrow(/"finding" is necessary/)
    expect(bad({ remediation: '' })).toThrow(/"remediation" is necessary/)
    expect(bad({ state: 'accepted', reason: undefined })).toThrow(
      /"reason" is necessary for accepted and not-fixed/,
    )
    expect(bad({ sha: 'nope' })).toThrow(/"sha" must be a commit SHA/)
  })

  it('refuses a gate with no command or no result', () => {
    expect(fails({ ...record(), gates: [{ command: 'pnpm test' }] })).toThrow(
      /gates 1 needs "command" and "result"/,
    )
  })
})
