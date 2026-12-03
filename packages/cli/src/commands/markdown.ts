import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { flag, parseArgs } from '../core/args'
import { UsageError, type Command } from '../core/command'
import { itemMarkdown, pageMarkdown } from '../markdown/page'

const USAGE = `skillsaw markdown <page> [--item <id>]

  Print the text of a skillsaw page as Markdown, for an LLM: the text, the lists, the tables and
  the Mermaid source of each diagram, with no styles and no scripts. It is the same text as the
  Markdown view of the page in a browser. Read a page with this command, not as HTML: the HTML
  has the styles and the scripts of the page too.

  <page>       A page or its folder (the folder of an index.html), relative to the repo root.
  --item <id>  A PRD only: the context of one work item (WI-n) or future item (FW-n). That is
               the item, the items that it waits for, the requirements that it covers, each
               screen, endpoint, decision and diagram that cites them, the endpoints, the data
               and the diagrams of the items that it waits for, the rollout, the risks and the
               open questions. The last section tells what is not in the text.`

/** The HTML file of a page, from its path or the path of its folder. */
function pageFile(root: string, path: string): string {
  const full = resolve(root, path)
  const file = existsSync(full) && statSync(full).isDirectory() ? join(full, 'index.html') : full
  if (!existsSync(file)) throw new UsageError(`no page at ${path}: no file ${file}`)
  return file
}

export const command: Command = {
  name: 'markdown',
  usage: USAGE,
  summary:
    'Print a page as Markdown for an LLM, or the context of one PRD work item: markdown <page> [--item WI-n]',
  run(argv, io) {
    const args = parseArgs(argv)
    const [path, ...rest] = args.positionals
    if (!path || rest.length) throw new UsageError('use `markdown <page> [--item <id>]`')
    const html = readFileSync(pageFile(io.cwd, path), 'utf8')
    const item = flag(args, 'item')
    const text =
      item === undefined
        ? pageMarkdown(html)
        : itemMarkdown(html, item, `\`skillsaw markdown ${path}\``)
    io.out(text.trimEnd())
    return 0
  },
}
