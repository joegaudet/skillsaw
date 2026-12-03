import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { polishCommand } from '../../src/commands/polish'
import { realExec, type Exec } from '../../src/polish/exec'
import { record } from './helpers'

const OLD = [
  'export class Retry {', // 1
  '  peek() { return null }', // 2
  '  finish() {', // 3
  '    this.count = 0', // 4
  '  }', // 5
  '  label() { return "a" }', // 6
  '  drop() { return null }', // 7
].join('\n')

/** The same file after a rebase: two lines above, `finish` has a new body, `label` is gone. */
const NEW = ['// one', '// two', ...OLD.split('\n')]
  .filter(l => !l.includes('label'))
  .map(l => l.replace('this.count = 0', 'this.reset()'))
  .join('\n')

const git = (root: string, ...args: string[]) =>
  execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim()

/** A repo with OLD at the first commit and NEW at HEAD, and a record of the first commit. */
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'polish-remap-'))
  git(root, 'init', '-q')
  git(root, 'config', 'user.email', 'a@example.com')
  git(root, 'config', 'user.name', 'A')
  mkdirSync(join(root, 'src'))
  writeFileSync(join(root, 'src/retry.ts'), OLD)
  writeFileSync(join(root, 'src/gone.ts'), 'x\n')
  git(root, 'add', 'src')
  git(root, 'commit', '-qm', 'one')
  const oldHead = git(root, 'rev-parse', 'HEAD')
  writeFileSync(join(root, 'src/retry.ts'), NEW)
  git(root, 'rm', '-q', 'src/gone.ts')
  git(root, 'commit', '-qam', 'two')
  const base = record().findings[0]!
  const f = (line: number, anchor?: object, file = 'src/retry.ts') => ({
    ...base,
    file,
    line,
    ...(anchor ? { anchor } : {}),
  })
  const data = {
    ...record(),
    head: oldHead,
    extra: 'kept',
    findings: [
      f(2, { snippet: 'peek() { return null }' }),
      f(7, { snippet: 'return null' }),
      f(4, { symbol: 'finish', snippet: 'this.count = 0' }),
      f(6, { symbol: 'label', snippet: 'return "a"' }),
      f(1, { snippet: 'x' }, 'src/gone.ts'),
      f(5),
      { ...base, line: undefined, file: 'src/retry.ts' },
    ],
  }
  writeFileSync(join(root, 'round.json'), JSON.stringify(data, null, 2))
  return { root, oldHead, head: git(root, 'rev-parse', 'HEAD') }
}

async function run(argv: string[], root: string, exec: Exec = realExec) {
  const out: string[] = []
  const io = { cwd: root, out: (l: string) => out.push(l), err: (l: string) => out.push(l) }
  const code = await polishCommand(exec).run(argv, io)
  return { code, out: out.join('\n') }
}

const findings = (root: string) =>
  (JSON.parse(readFileSync(join(root, 'round.json'), 'utf8')) as { findings: { line?: number }[] })
    .findings

describe('polish remap', () => {
  it('prints the new line of each finding and changes nothing with no --write', async () => {
    const { root, oldHead, head } = fixture()
    const before = readFileSync(join(root, 'round.json'), 'utf8')
    const r = await run(['remap', '--record', 'round.json', '--head', 'HEAD'], root)
    expect(r.code).toBe(0)
    expect(r.out.split('\n')).toEqual([
      `head ${oldHead} -> ${head}`,
      'src/retry.ts:2 -> 4',
      'src/retry.ts:7 -> 8',
      'src/retry.ts:4 -> 5 (symbol finish)',
      'src/retry.ts:6 -> body (the anchor is not at the new head)',
      'src/gone.ts:1 -> body (the file is not at the new head)',
      'src/retry.ts:5 -> body (no anchor)',
      '3 findings go to the body. Give --write to change round.json.',
    ])
    expect(readFileSync(join(root, 'round.json'), 'utf8')).toBe(before)
  })

  it('writes the new lines and head with --write, and keeps the other fields', async () => {
    const { root, head } = fixture()
    const r = await run(['remap', '--record', 'round.json', '--head', 'HEAD', '--write'], root)
    expect(r.code).toBe(0)
    expect(r.out).toContain('3 findings go to the body. Wrote round.json.')
    const data = JSON.parse(readFileSync(join(root, 'round.json'), 'utf8'))
    expect(data.head).toBe(head)
    expect(data.extra).toBe('kept')
    expect(findings(root).map(f => f.line)).toEqual([
      4,
      8,
      5,
      undefined,
      undefined,
      undefined,
      undefined,
    ])
  })

  it('takes the head of the pull request with --pr', async () => {
    const { root, head } = fixture()
    const calls: string[][] = []
    const exec: Exec = (cmd, args, input) => {
      if (cmd !== 'gh') return realExec(cmd, args, input)
      calls.push(args)
      return { code: 0, stdout: `${head}\n`, stderr: '' }
    }
    const r = await run(
      ['remap', '--record', 'round.json', '--pr', '7', '--repo', 'acme/widget'],
      root,
      exec,
    )
    expect(r.code).toBe(0)
    expect(r.out).toContain(`-> ${head}`)
    expect(calls).toEqual([['api', 'repos/acme/widget/pulls/7', '--jq', '.head.sha']])
  })

  it('changes nothing when the head is the record head', async () => {
    const { root, oldHead } = fixture()
    const r = await run(['remap', '--record', 'round.json', '--head', oldHead, '--write'], root)
    expect(r.out).toBe(`The record head is ${oldHead} already. Nothing to change.`)
    expect(findings(root)[1]!.line).toBe(7)
  })

  it('gives a usage error for a bad head or missing arguments', async () => {
    const { root } = fixture()
    await expect(run(['remap', '--record', 'round.json', '--head', 'nope'], root)).rejects.toThrow(
      /cannot find the commit nope/,
    )
    await expect(run(['remap', '--record', 'round.json'], root)).rejects.toThrow(
      /polish remap needs --pr NUMBER or --head REF/,
    )
  })
})
