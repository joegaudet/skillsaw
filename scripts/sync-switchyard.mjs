#!/usr/bin/env node
// Copies the Switchyard skills and rule into this repo from `@switchyard-ts/skills`.
// The switchyard repo owns those files. Do not edit the copies here: change them in switchyard,
// publish, then run this script.
//
//   node scripts/sync-switchyard.mjs [--version X.Y.Z] [--from DIR]   copy, and write the lock
//   node scripts/sync-switchyard.mjs --check [--from DIR]             exit 1 if the copy is not good
//
// --from DIR  a local `packages/skills` folder of a switchyard checkout, in place of npm.
// --version   the npm version to copy. Default: the newest on npm.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGE = '@switchyard-ts/skills'
const LOCK = 'scripts/switchyard.lock.json'

function files(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  )
}

const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')

/** The version and the files of a source folder: `assets/skills/**` and `assets/rules/**`. */
function read(from) {
  const pkg = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8'))
  if (pkg.name !== PACKAGE) throw new Error(`${from} is not the ${PACKAGE} package`)
  const assets = join(from, 'assets')
  const entries = files(assets).map(f => [relative(assets, f).split('\\').join('/'), f])
  if (!entries.length) throw new Error(`${from} has no assets`)
  return { version: pkg.version, entries: entries.sort(([a], [b]) => a.localeCompare(b)) }
}

function readLock(repo) {
  const path = join(repo, LOCK)
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { version: '', files: {} }
}

/**
 * Copies the files of the source into `repo`, removes copies that the source does not have any
 * more, and writes the lock. Returns the lock.
 */
export function sync({ from, repo }) {
  const { version, entries } = read(from)
  const old = readLock(repo)
  const lock = { package: PACKAGE, version, files: {} }
  for (const [path, source] of entries) {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    cpSync(source, join(repo, path))
    lock.files[path] = hash(source)
  }
  for (const path of Object.keys(old.files)) {
    if (!(path in lock.files)) rmSync(join(repo, path), { force: true })
  }
  mkdirSync(join(repo, 'scripts'), { recursive: true })
  writeFileSync(join(repo, LOCK), JSON.stringify(lock, null, 2) + '\n')
  return lock
}

/**
 * Returns the problems of the copy in `repo`, one line for each. Empty when the copy is good.
 * Without `from`, it compares the copy with the lock (a hand edit). With `from`, it also
 * compares the lock with the source (out of date).
 */
export function check({ repo, from }) {
  const lock = readLock(repo)
  const problems = []
  for (const [path, sum] of Object.entries(lock.files)) {
    const file = join(repo, path)
    if (!existsSync(file)) problems.push(`${path} is missing; run scripts/sync-switchyard.mjs`)
    else if (hash(file) !== sum)
      problems.push(`${path} was edited by hand; change it in switchyard, then sync`)
  }
  if (from) {
    const { version, entries } = read(from)
    if (version !== lock.version)
      problems.push(`the copy is version ${lock.version || 'none'}, the source is ${version}`)
    const source = new Map(entries.map(([path, file]) => [path, hash(file)]))
    for (const [path, sum] of source) {
      if (lock.files[path] !== sum) problems.push(`${path} is out of date`)
    }
    for (const path of Object.keys(lock.files)) {
      if (!source.has(path)) problems.push(`${path} is not in the source any more`)
    }
  }
  return problems
}

/** Downloads the package from npm into a temp folder. Returns the folder of the package. */
function fetch(version) {
  if (!/^[\w.-]+$/.test(version)) throw new Error(`bad version: ${version}`)
  const dir = mkdtempSync(join(tmpdir(), 'switchyard-skills-'))
  const out = execFileSync(
    'npm',
    ['pack', `${PACKAGE}@${version}`, '--pack-destination', dir, '--silent'],
    {
      encoding: 'utf8',
    },
  )
  const tarball = join(dir, out.trim().split('\n').pop())
  execFileSync('tar', ['-xzf', tarball, '-C', dir])
  return join(dir, 'package')
}

function main(argv) {
  const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
  const value = name => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined)
  const from = value('--from') ?? fetch(value('--version') ?? 'latest')
  if (argv.includes('--check')) {
    const problems = check({ repo, from })
    for (const p of problems) console.error(p)
    console.log(
      problems.length ? `${problems.length} problem(s)` : 'The Switchyard copy is up to date.',
    )
    return problems.length ? 1 : 0
  }
  const lock = sync({ from, repo })
  console.log(`Copied ${Object.keys(lock.files).length} files of ${PACKAGE}@${lock.version}.`)
  return 0
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  process.exit(main(process.argv.slice(2)))
