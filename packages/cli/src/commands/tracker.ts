import { flag, parseArgs } from '../core/args'
import { UsageError, type Command } from '../core/command'
import { loadConfig, saveConfig } from '../core/config'
import { pageUrl, TRACKERS } from '../core/tracker'

const USAGE = `skillsaw tracker <action>

  show   Print the tracker config as JSON. Exit code 1: the repo has no tracker config.
  set [--kind ${TRACKERS.join('|')}] [--space NAME] [--pages-url URL] [--issue-url URL]
         Write the tracker config into .skillsaw/config.json. One flag or more is necessary.
  url <file>
         Print the URL that opens a page from a ticket.

  --kind       The issue tracker of the repo.
  --space      The team, the repo (owner/name) or the project key where tickets go.
  --pages-url  The https URL where the pages of the repo are served. A ticket links a page under it.
               With no pages URL, url gives the blob URL of a GitHub remote origin.
  --issue-url  The https URL of an issue, with {id} for the issue ID, for example
               https://linear.app/team/issue/{id}. tree build copies it into links.json.
  <file>       A page or its folder, relative to the repo root.`

/** The tracker section of the config, with string values only. */
function section(raw: Record<string, unknown>): Record<string, string> | undefined {
  const t = raw.tracker
  if (typeof t !== 'object' || t === null) return undefined
  return Object.fromEntries(
    Object.entries(t).filter((e): e is [string, string] => typeof e[1] === 'string'),
  )
}

export const command: Command = {
  name: 'tracker',
  usage: USAGE,
  summary:
    'Show or set the issue tracker, or print the URL of a page for a ticket: tracker show | tracker set --kind K --space S --pages-url URL | tracker url <file>',
  run(argv, io) {
    const args = parseArgs(argv)
    const [action, path] = args.positionals
    const config = loadConfig(io.cwd)
    const tracker = section(config.raw)
    if (action === 'show') {
      io.out(JSON.stringify(tracker ?? {}, null, 2))
      // Exit code 1 tells a skill that the repo has no tracker config, so the skill asks for it.
      return tracker ? 0 : 1
    }
    if (action === 'set') {
      const kind = flag(args, 'kind')
      const space = flag(args, 'space')
      const pagesUrl = flag(args, 'pages-url')
      const issueUrl = flag(args, 'issue-url')
      if (kind !== undefined && !(TRACKERS as readonly string[]).includes(kind))
        throw new UsageError(`--kind must be one of: ${TRACKERS.join(', ')}`)
      if (pagesUrl !== undefined && !/^https:\/\/[^\s"<>]+$/.test(pagesUrl))
        throw new UsageError('--pages-url must be an https URL')
      if (
        issueUrl !== undefined &&
        !(/^https:\/\/[^\s"<>]+$/.test(issueUrl) && issueUrl.includes('{id}'))
      )
        throw new UsageError('--issue-url must be an https URL with {id} in it')
      const patch = Object.fromEntries(
        Object.entries({ kind, space, pagesUrl, issueUrl }).filter(e => e[1] !== undefined),
      )
      if (!Object.keys(patch).length)
        throw new UsageError('tracker set needs one flag or more, for example --kind')
      saveConfig(io.cwd, { tracker: patch })
      io.out(JSON.stringify(section(loadConfig(io.cwd).raw), null, 2))
      return 0
    }
    if (action === 'url') {
      if (!path) throw new UsageError('use `tracker url <file>`')
      io.out(pageUrl(io.cwd, path, tracker?.pagesUrl))
      return 0
    }
    throw new UsageError('use `tracker show`, `tracker set` or `tracker url`')
  },
}
