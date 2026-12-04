// The review guides of a diff: each REVIEW.md in the root of the repo and in each folder above a
// changed file. The code review reads them, and the round record lists them in "guides".
import { readdirSync, statSync } from 'node:fs'
import { join, posix } from 'node:path'
import { unquote } from './diff'

const GUIDE = /^review\.md$/i
const HEADER = 'diff --git '

/** The two paths of a `diff --git` header, with no `a/` and `b/`. */
function headerPaths(rest: string): string[] {
  if (rest.startsWith('"') || rest.endsWith('"')) {
    const parts = rest.match(/"(?:[^"\\]|\\.)*"|\S+/g) ?? []
    return parts.map(p => (p.startsWith('"') ? unquote(p.slice(1, -1)) : p).replace(/^[ab]\//, ''))
  }
  // With no rename, the two halves are the same: this also finds a path with a space.
  const n = (rest.length - 5) / 2
  if (Number.isInteger(n) && rest.slice(2, 2 + n) === rest.slice(5 + n))
    return [rest.slice(2, 2 + n)]
  const split = rest.indexOf(' b/')
  return [rest.slice(2, split), rest.slice(split + 3)]
}

/**
 * Each path of a unified diff of git: the old and the new path of a changed, added, deleted,
 * renamed or binary file. A line of a hunk starts with a mark, so no hunk line is a header.
 */
export function changedFiles(diff: string): string[] {
  const out = new Set<string>()
  for (const line of diff.split('\n'))
    if (line.startsWith(HEADER)) for (const p of headerPaths(line.slice(HEADER.length))) out.add(p)
  return [...out].sort()
}

const isFile = (path: string) => {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

/** The names of the review guides in one folder of the repo. */
function guidesIn(root: string, dir: string): string[] {
  let names: string[]
  try {
    names = readdirSync(join(root, dir))
  } catch {
    return []
  }
  return names
    .filter(n => GUIDE.test(n) && isFile(join(root, dir, n)))
    .map(n => (dir ? `${dir}/${n}` : n))
}

/**
 * The review guides of the changed files: each `REVIEW.md` (in any case) in the root of the repo
 * and in each folder above a changed file. The root guide is first, then the others by path.
 */
export function reviewGuides(root: string, files: string[]): string[] {
  const dirs = new Set([''])
  for (const file of files) {
    const parts = posix.normalize(file).split('/').slice(0, -1)
    parts.forEach((_, i) => dirs.add(parts.slice(0, i + 1).join('/')))
  }
  const depth = (p: string) => p.split('/').length
  return [...dirs]
    .flatMap(d => guidesIn(root, d))
    .sort((a, b) => depth(a) - depth(b) || (a < b ? -1 : 1))
}

/** The guides of the diff that the round record does not list. */
export function missingGuides(guides: string[], listed: string[] = []): string[] {
  const have = new Set(listed.map(p => posix.normalize(p)))
  return guides.filter(g => !have.has(g))
}
