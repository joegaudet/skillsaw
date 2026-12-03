import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { check, sync } from './sync-switchyard.mjs'

const repo = join(dirname(fileURLToPath(import.meta.url)), '..')

/** A source like `@switchyard-ts/skills`: a package.json and an assets folder. */
function source(version = '1.2.3') {
  const dir = mkdtempSync(join(tmpdir(), 'sy-src-'))
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: '@switchyard-ts/skills', version }),
  )
  mkdirSync(join(dir, 'assets/skills/switchyard'), { recursive: true })
  mkdirSync(join(dir, 'assets/rules'), { recursive: true })
  writeFileSync(join(dir, 'assets/skills/switchyard/SKILL.md'), '# switchyard\n')
  writeFileSync(join(dir, 'assets/rules/switchyard-state-machines.md'), '# rule\n')
  return dir
}

test('sync copies the skills and rules, and writes a lock with the version and a hash of each file', () => {
  const target = mkdtempSync(join(tmpdir(), 'sy-dst-'))
  const lock = sync({ from: source(), repo: target })
  assert.equal(lock.version, '1.2.3')
  assert.deepEqual(Object.keys(lock.files).sort(), [
    'rules/switchyard-state-machines.md',
    'skills/switchyard/SKILL.md',
  ])
  assert.equal(readFileSync(join(target, 'skills/switchyard/SKILL.md'), 'utf8'), '# switchyard\n')
  assert.deepEqual(
    JSON.parse(readFileSync(join(target, 'scripts/switchyard.lock.json'), 'utf8')),
    lock,
  )
})

test('check passes after a sync, and names a file that was edited by hand', () => {
  const target = mkdtempSync(join(tmpdir(), 'sy-dst-'))
  sync({ from: source(), repo: target })
  assert.deepEqual(check({ repo: target }), [])
  writeFileSync(join(target, 'skills/switchyard/SKILL.md'), '# changed\n')
  assert.match(check({ repo: target }).join('\n'), /skills\/switchyard\/SKILL\.md.*edited/)
})

test('check with a source names a file that is out of date and a new version', () => {
  const target = mkdtempSync(join(tmpdir(), 'sy-dst-'))
  const from = source()
  sync({ from, repo: target })
  const newer = mkdtempSync(join(tmpdir(), 'sy-src-'))
  cpSync(from, newer, { recursive: true })
  writeFileSync(
    join(newer, 'package.json'),
    JSON.stringify({ name: '@switchyard-ts/skills', version: '1.3.0' }),
  )
  writeFileSync(join(newer, 'assets/rules/switchyard-state-machines.md'), '# rule v2\n')
  const problems = check({ repo: target, from: newer }).join('\n')
  assert.match(problems, /1\.2\.3.*1\.3\.0/)
  assert.match(problems, /rules\/switchyard-state-machines\.md.*out of date/)
})

test('sync removes a file that the source does not have any more', () => {
  const target = mkdtempSync(join(tmpdir(), 'sy-dst-'))
  const from = source()
  mkdirSync(join(from, 'assets/skills/switchyard/reference'))
  writeFileSync(join(from, 'assets/skills/switchyard/reference/old.md'), 'old\n')
  sync({ from, repo: target })
  sync({ from: source(), repo: target })
  assert.throws(() => readFileSync(join(target, 'skills/switchyard/reference/old.md')))
})

test('sync refuses a source that is not the switchyard skills package', () => {
  const dir = mkdtempSync(join(tmpdir(), 'sy-src-'))
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'other', version: '1.0.0' }))
  assert.throws(
    () => sync({ from: dir, repo: mkdtempSync(join(tmpdir(), 'sy-dst-')) }),
    /@switchyard-ts\/skills/,
  )
})

test('the copy in this repo matches its lock', () => {
  assert.deepEqual(check({ repo }), [])
})
