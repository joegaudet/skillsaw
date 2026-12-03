// Reads the text that a `gh pr` or `gh issue` command writes to GitHub: the title, the body and
// the body file. This is a small shell reader for the hook. It knows quotes, escapes and heredocs.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const WRITES: Record<string, string[]> = {
  pr: ['create', 'comment', 'edit', 'review', 'close'],
  issue: ['create', 'comment', 'edit', 'close'],
}
const TEXT_FLAGS = new Set(['--title', '-t', '--body', '-b', '--comment', '-c'])
const FILE_FLAGS = new Set(['--body-file', '-F'])
// A token that ends one command: the next command can use the same flags.
const END = ';'
const HOLE = '\u0000'

/** `$(cat <<'EOF' … EOF)`: a body in a command substitution. */
const SUBSTITUTION =
  /\$\(\s*cat\s+<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1[ \t]*\n([\s\S]*?)\n[ \t]*\2[ \t]*\n?\s*\)/g
/** `<<'EOF' … EOF`: a body on the standard input. */
const HEREDOC = /<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1[^\n]*\n([\s\S]*?)\n[ \t]*\2[ \t]*(?=\n|$)/g

interface Parsed {
  tokens: string[]
  stdin?: string
}

/** Replaces each heredoc with a hole, and keeps its body. */
function heredocs(command: string): { text: string; bodies: string[]; stdin?: string } {
  const bodies: string[] = []
  const hole = (body: string) => `${HOLE}${bodies.push(body) - 1}${HOLE}`
  let text = command.replace(SUBSTITUTION, (_all, _q, _tag, body: string) => hole(body))
  let stdin: string | undefined
  text = text.replace(HEREDOC, (_all, _q, _tag, body: string) => {
    stdin = body
    return ''
  })
  return { text, bodies, stdin }
}

/** The quoted part of a word that starts at `i`, and the index after it. */
function quoted(text: string, i: number): [string, number] {
  const q = text[i]!
  let out = ''
  let j = i + 1
  for (; j < text.length && text[j] !== q; j++) {
    if (q === '"' && text[j] === '\\' && '"\\$`'.includes(text[j + 1] ?? '')) j++
    out += text[j]
  }
  return [out, j + 1]
}

/** Splits a command into words. `&&`, `||`, `|`, `;` and a new line become END. */
function words(text: string): string[] {
  const out: string[] = []
  let cur: string | null = null
  const push = () => {
    if (cur !== null) out.push(cur)
    cur = null
  }
  for (let i = 0; i < text.length;) {
    const c = text[i]!
    if (c === '\\' && text[i + 1] === '\n') i += 2
    else if (/[ \t]/.test(c)) (push(), i++)
    else if (/[;&|\n]/.test(c)) (push(), out.push(END), (i += text[i + 1] === c ? 2 : 1))
    else if (c === '"' || c === "'") {
      const [part, next] = quoted(text, i)
      cur = (cur ?? '') + part
      i = next
    } else {
      if (c === '\\') i++
      cur = (cur ?? '') + (text[i] ?? '')
      i++
    }
  }
  push()
  return out
}

function parse(command: string): Parsed {
  const { text, bodies, stdin } = heredocs(command)
  const fill = (w: string) =>
    w.replace(new RegExp(`${HOLE}(\\d+)${HOLE}`, 'g'), (_m, n: string) => bodies[Number(n)]!)
  return { tokens: words(text).map(fill), stdin }
}

/** The text of the flags of one gh command, from the word after its action to the end of the command. */
function flagTexts(
  tokens: string[],
  from: number,
  read: (file: string) => string | undefined,
): string[] {
  const out: string[] = []
  for (let i = from; i < tokens.length && tokens[i] !== END; i++) {
    const [flag, inline] = tokens[i]!.startsWith('--') ? tokens[i]!.split(/=(.*)/s) : [tokens[i]!]
    if (!TEXT_FLAGS.has(flag!) && !FILE_FLAGS.has(flag!)) continue
    const value = inline ?? tokens[++i]
    if (value === undefined || value === END) break
    const text = FILE_FLAGS.has(flag!) ? read(value) : value
    if (text) out.push(text)
  }
  return out
}

/**
 * The texts that each `gh pr` or `gh issue` command of a shell command writes: titles, bodies,
 * comments and body files. A body file is relative to `cwd`; `-` is a heredoc on the standard input.
 */
export function ghTexts(command: string, cwd: string): string[] {
  const { tokens, stdin } = parse(command)
  const read = (file: string) => {
    if (file === '-') return stdin
    const path = resolve(cwd, file)
    return existsSync(path) ? readFileSync(path, 'utf8') : undefined
  }
  const out: string[] = []
  tokens.forEach((t, i) => {
    const writes = WRITES[tokens[i + 1] ?? '']
    if ((t === 'gh' || t.endsWith('/gh')) && writes?.includes(tokens[i + 2] ?? ''))
      out.push(...flagTexts(tokens, i + 3, read))
  })
  return out
}
