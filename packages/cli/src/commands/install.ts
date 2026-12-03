import { resolve } from 'node:path'
import { flag, parseArgs } from '../core/args'
import type { Command } from '../core/command'
import { install } from '../core/install'

const USAGE = `skillsaw install [--repo DIR] [--dry-run]

  Copy the skills into .claude/skills and .agents/skills, the rules into .claude/rules and
  .agents/rules, and the agents into .claude/agents. Write the skillsaw block into AGENTS.md.

  --repo DIR   The repo to install into. Default: the repo of the current folder.
  --dry-run    Print the paths and write nothing.`

export const command: Command = {
  name: 'install',
  usage: USAGE,
  summary:
    'Copy the skills and rules into this repo (.claude/ and .agents/). Options: --repo DIR, --dry-run',
  run(argv, io) {
    const args = parseArgs(argv, { booleans: ['dry-run'] })
    const repo = resolve(io.cwd, flag(args, 'repo') ?? '.')
    const dryRun = args.flags['dry-run'] === true
    const written = install(repo, { dryRun })
    for (const path of written) io.out(path)
    io.out(`${dryRun ? 'Would write' : 'Wrote'} ${written.length} files.`)
    // An install runs with no prompt, because an agent can run it. The skill asks the questions.
    if (!dryRun)
      io.out(
        'Next: tell your agent to do the configure skill. It sets the livery, the folders and the issue tracker.',
      )
    return 0
  },
}
