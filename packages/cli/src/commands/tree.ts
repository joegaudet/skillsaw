import { parseArgs, required, type Args } from '../core/args'
import { printCheck } from '../core/check'
import { UsageError, type Command, type IO } from '../core/command'
import { buildTree, checkTree, publishRecord, showTree, stalePages } from '../tree/tree'

const USAGE = `skillsaw tree <action>

  build               Write the knowledge base page and tree.json (when it is absent) into the
                      tree folder, and the breadcrumbs into each page and kind index. Each new and
                      build of a kind does this too. In a repo with no pages it writes nothing.
  show                Print the tree: each group as a heading, then <key>  <status>  <title>,
                      indented under the parent. The pages with no group are under "Not placed".
  check [--strict]    Print the problems of tree.json: a key or a parent that names no page, a
                      loop of parents, an unknown or a duplicate group, a url that is not
                      https://claude.ai/. --strict also fails on each page that is not placed.
                      Exit code 1: tree.json has a problem.
  stale               Print <key>  <path> of each page, kind index and of the knowledge base
                      (tree) whose file is not the published file. Parents come before children,
                      the knowledge base last: publish in this order. With none: none.
  publish-record <key|dir|file> --url URL
                      Write the claude.ai link and the sha256 of the file now into published of
                      tree.json, then build the tree again.

  <key>    <kind>/<folder name> such as prd/2026-12-02-hold-queue, <kind>/index, or tree.
  The tree folder is docs.tree of the config (\`docs set --tree DIR\`); default: the common
  parent of the kind folders.`

const HINT =
  'use `tree build`, `show`, `check`, `stale` or `publish-record`; run `skillsaw tree --help`'

interface Call {
  args: Args
  rest: string[]
  io: IO
}

function runBuild(c: Call): number {
  const built = buildTree(c.io.cwd)
  if (!built) c.io.out('no pages: nothing to build')
  else {
    c.io.out(
      `${built.path}: ${built.pages} ${built.pages === 1 ? 'page' : 'pages'} in ${built.groups} ${built.groups === 1 ? 'group' : 'groups'}`,
    )
    const { links } = built
    if (links)
      c.io.out(
        `${links.path}: ${links.issues} ${links.issues === 1 ? 'issue' : 'issues'}, ${links.items} work ${links.items === 1 ? 'item' : 'items'}`,
      )
  }
  return 0
}

function runShow(c: Call): number {
  const lines = showTree(c.io.cwd)
  c.io.out(lines.length ? lines.join('\n') : 'no pages')
  return 0
}

function runCheck(c: Call): number {
  const { path, errors } = checkTree(c.io.cwd, c.args.flags.strict === true)
  return printCheck(c.io, path, errors) ? 1 : 0
}

function runStale(c: Call): number {
  const stale = stalePages(c.io.cwd)
  c.io.out(stale.length ? stale.map(([key, path]) => `${key}  ${path}`).join('\n') : 'none')
  return 0
}

function runPublishRecord(c: Call): number {
  if (!c.rest[0]) throw new UsageError('tree publish-record needs a key, a folder or a file')
  const url = required(c.args, 'url')
  c.io.out(`${publishRecord(c.io.cwd, c.rest[0], url)}: published at ${url}`)
  return 0
}

const ACTIONS = new Map<string | undefined, (c: Call) => number>([
  ['build', runBuild],
  ['show', runShow],
  ['check', runCheck],
  ['stale', runStale],
  ['publish-record', runPublishRecord],
])

export const command: Command = {
  name: 'tree',
  usage: USAGE,
  summary:
    'Knowledge base of all pages, with breadcrumbs: tree build | show | check [--strict] | stale | publish-record',
  run(argv, io) {
    const args = parseArgs(argv, { booleans: ['strict'] })
    const [action, ...rest] = args.positionals
    const handler = ACTIONS.get(action)
    if (!handler) throw new UsageError(HINT)
    return handler({ args, rest, io })
  },
}
