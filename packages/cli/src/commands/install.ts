import { resolve } from 'node:path'
import { flag, parseArgs } from '../core/args'
import type { Command } from '../core/command'
import { install } from '../core/install'
import { assertGitRepo, isTracked, makeLocal } from '../core/local'

const USAGE = `skillsaw install [--repo DIR] [--local] [--dry-run]

  Copy the skills into .claude/skills and .agents/skills, the rules into .claude/rules and
  .agents/rules, and the agents into .claude/agents. Write the skillsaw block into AGENTS.md.

  --repo DIR   The repo to install into. Default: the repo of the current folder.
  --local      Install for you only. Mark the repo local in .skillsaw/config.json, and write
               each skillsaw path into .git/info/exclude, so git does not show them to
               your team. An AGENTS.md that git tracks stays as it is. Later, each
               \`docs set\` and \`livery set\` keeps the list current. \`skillsaw local --off\` undoes it.
  --dry-run    Print the paths and write nothing.`

export const command: Command = {
  name: 'install',
  usage: USAGE,
  summary:
    'Copy the skills and rules into this repo (.claude/ and .agents/). Options: --repo DIR, --local, --dry-run',
  run(argv, io) {
    const args = parseArgs(argv, { booleans: ['dry-run', 'local'] })
    const repo = resolve(io.cwd, flag(args, 'repo') ?? '.')
    const dryRun = args.flags['dry-run'] === true
    const local = args.flags.local === true
    // Fail before the copy when a local install cannot hide its files.
    if (local) assertGitRepo(repo)
    const keepAgents = local && isTracked(repo, 'AGENTS.md')
    const written = install(repo, { dryRun, keepAgents })
    for (const path of written) io.out(path)
    io.out(`${dryRun ? 'Would write' : 'Wrote'} ${written.length} files.`)
    if (local && !dryRun) {
      io.out(`Local install: git does not show these files. The list is in ${makeLocal(repo)}.`)
      if (keepAgents)
        io.out(
          'AGENTS.md: git tracks it, so it stays as it is. Claude Code reads .claude/skills; tell another agent to read .agents/skills.',
        )
    }
    // An install runs with no prompt, because an agent can run it. The skill asks the questions.
    if (!dryRun)
      io.out(
        'Next: tell your agent to do the configure skill. It sets the livery, the folders and the issue tracker.',
      )
    return 0
  },
}
