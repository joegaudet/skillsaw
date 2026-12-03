import { parseArgs } from '../core/args'
import { UsageError, type Command } from '../core/command'
import { publishFolder, shownDir, sizeOf } from '../publish/publish'

const USAGE = `skillsaw publish <page> [--json]

  Write the publish folder of a page: the files that go to claude.ai as one artifact. The folder
  is .skillsaw/publish/<key>/, which git ignores. The page in the repo does not change.

    index.html      The page. Its styles and scripts are files in assets/, so the page is small
                    for an agent that reads it. Its first lines tell where the Markdown is.
    index.md        The text of the page as Markdown, with the Mermaid source of each diagram.
    items/<id>.md   A PRD only: the context of each work item, as \`markdown --item\` gives it.
    assets/         The styles, the scripts and Mermaid with its licence.
    ui/, shots/ …   The files of the page folder that the page uses.

  A link to a page that has a claude.ai link (tree.json) gets that link. Publish all the files of
  the folder as one artifact, then run \`tree publish-record <key> --url <link>\`.

  <page>   A key (prd/2026-12-01-slug, prd/index, tree), a page folder or its index.html.
  --json   Print {"key", "dir", "files": [{"as", "path"}]}: "as" is the path in the artifact,
           "path" is the absolute path of the file.`

export const command: Command = {
  name: 'publish',
  usage: USAGE,
  summary: 'Write the files of a page for claude.ai: the page, its Markdown and its assets',
  run(argv, io) {
    const args = parseArgs(argv, { booleans: ['json'] })
    const [target, extra] = args.positionals
    if (!target || extra !== undefined) throw new UsageError('use `publish <page> [--json]`')
    const out = publishFolder(io.cwd, target)
    if (args.flags.json === true) {
      io.out(JSON.stringify(out, null, 2))
      return 0
    }
    const kb = sizeOf(out.files) / 1024
    const size =
      kb < 1024 ? `${Math.ceil(kb)} KB` : `${(kb / 1024).toFixed(1).replace(/\.0$/, '')} MB`
    io.out(`${shownDir(io.cwd, out.dir)}: ${out.files.length} files, ${size}`)
    for (const f of out.files) io.out(`  ${f.as}`)
    return 0
  },
}
