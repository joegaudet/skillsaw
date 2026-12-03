import { existsSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parseArgs } from '../core/args'
import { UsageError, type Command } from '../core/command'
import { docsDir, loadConfig } from '../core/config'
import { updateIndex } from '../core/index-page'
import { isKind, KINDS, type Kind } from '../core/kinds'

const USAGE = `skillsaw index <kind>

  <kind>   ${Object.keys(KINDS).join(', ')} or all.

  Write the index page of the kind again, from the pages in its folder. \`all\` writes the index
  of each kind that has a page or an index already; \`index <kind>\` always writes.
  The command prints one line for each index and one line for each page that it does not list.`

/** True when the folder of the kind has an index or a page. `index all` does not make a folder for a kind with none. */
function inUse(root: string, kind: Kind): boolean {
  const dir = join(root, docsDir(loadConfig(root), kind))
  if (!existsSync(dir)) return false
  return readdirSync(dir).some(
    name => name === 'index.html' || existsSync(join(dir, name, 'index.html')),
  )
}

export const command: Command = {
  name: 'index',
  usage: USAGE,
  summary: `Write the index page of an artifact type: index <${Object.keys(KINDS).join('|')}|all>`,
  run(argv, io) {
    const which = parseArgs(argv).positionals[0] ?? ''
    if (which !== 'all' && !isKind(which)) {
      throw new UsageError(`index needs a kind: ${Object.keys(KINDS).join(', ')} or all`)
    }
    const kinds = which === 'all' ? (Object.keys(KINDS) as Kind[]) : [which]
    for (const kind of kinds) {
      if (which === 'all' && !inUse(io.cwd, kind)) {
        io.out(`${docsDir(loadConfig(io.cwd), kind)}: no pages, no index`)
        continue
      }
      const { path, rows, skipped } = updateIndex(io.cwd, kind)
      io.out(
        `${relative(io.cwd, path)}: ${rows.length} ${rows.length === 1 ? 'record' : 'records'}`,
      )
      for (const page of skipped) io.err(`skipped ${relative(io.cwd, page)}: not a skillsaw page`)
    }
    return 0
  },
}
