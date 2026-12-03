// The lines of a unified diff where GitHub accepts a review comment.

/** A path of a `+++` header: with no `b/`, the tab that git adds after a path with a space, or the C quotes of git. */
function newPath(header: string): string | undefined {
  let p = header.slice(4).replace(/\t$/, '')
  if (p.startsWith('"')) p = unquote(p.slice(1, -1))
  return p === '/dev/null' ? undefined : p.replace(/^b\//, '')
}

/** Decodes a path that git quotes: `\303\251` is the UTF-8 bytes of "é". */
function unquote(s: string): string {
  const named: Record<string, number> = { n: 10, t: 9, '"': 34, '\\': 92 }
  const bytes: number[] = []
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '\\') {
      bytes.push(...Buffer.from(s[i]!))
    } else if (/[0-7]/.test(s[i + 1] ?? '')) {
      bytes.push(parseInt(s.slice(i + 1, i + 4), 8))
      i += 3
    } else {
      bytes.push(named[s[i + 1]!] ?? s.charCodeAt(i + 1))
      i += 1
    }
  }
  return Buffer.from(bytes).toString('utf8')
}

/**
 * For each file of the diff, the line numbers of the new side that are in a hunk: the added lines
 * and the context lines. A renamed file has its new path. A deleted file, or a rename or a binary
 * file with no hunk, has no entry.
 */
export function diffLines(diff: string): Map<string, Set<number>> {
  const out = new Map<string, Set<number>>()
  let file: string | undefined
  let line = 0
  let oldLeft = 0
  let newLeft = 0
  for (const text of diff.split('\n')) {
    // The counts of the hunk header end the hunk, so an added line "++x" is not a "+++" header.
    if (oldLeft > 0 || newLeft > 0) {
      const mark = text[0]
      if (mark === '\\') continue
      if (mark !== '+') oldLeft--
      if (mark !== '-') {
        if (file) out.get(file)!.add(line)
        line++
        newLeft--
      }
      continue
    }
    if (text.startsWith('+++ ')) {
      file = newPath(text)
      if (file && !out.has(file)) out.set(file, new Set())
      continue
    }
    const hunk = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(text)
    if (hunk) {
      oldLeft = Number(hunk[1] ?? 1)
      line = Number(hunk[2])
      newLeft = Number(hunk[3] ?? 1)
    }
  }
  for (const [f, s] of out) if (!s.size) out.delete(f)
  return out
}
