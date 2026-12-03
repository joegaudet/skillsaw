import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { diffLines } from '../../src/polish/diff'

const fixture = (name: string) =>
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures', name), 'utf8')

const sorted = (s: Set<number> | undefined) => [...(s ?? [])].sort((a, b) => a - b)

describe('diffLines', () => {
  const lines = diffLines(fixture('pr.diff'))

  it('gives the added and the context lines of the new side of each hunk', () => {
    expect(sorted(lines.get('new.txt'))).toEqual([2, 3, 4, 5, 6, 7, 8])
  })
  it('uses the new path of a renamed file, not the old path', () => {
    expect(lines.has('old.txt')).toBe(false)
  })
  it('counts an added line that starts with "++" as an added line, not as a file header', () => {
    expect(sorted(lines.get('src.ts'))).toEqual([1, 2, 3, 4])
  })
  it('ignores the "No newline at end of file" marks', () => {
    expect(sorted(lines.get('tail.txt'))).toEqual([1, 2, 3])
  })
  it('has no lines for a deleted file', () => {
    expect(lines.has('gone.txt')).toBe(false)
    expect(lines.has('/dev/null')).toBe(false)
  })
  it('reads a path with spaces and a non-Latin letter, with the tab that git adds after it', () => {
    expect(sorted(lines.get('dir with space/café.md'))).toEqual([1])
  })
  it('reads a path that git quotes, and has no lines for a rename with no change', () => {
    const quoted = diffLines(fixture('quoted.diff'))
    expect(sorted(quoted.get('dir with space/café.md'))).toEqual([1])
    expect(quoted.has('lib.ts')).toBe(false)
  })
})
