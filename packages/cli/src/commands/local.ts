import { resolve } from 'node:path'
import { flag, parseArgs } from '../core/args'
import type { Command } from '../core/command'
import { localPaths, makeLocal, unmakeLocal } from '../core/local'

const USAGE = `skillsaw local [--repo DIR] [--off]

  Keep skillsaw on this machine: mark the repo local in .skillsaw/config.json, and write each
  path that skillsaw writes (the config, the copied skills, the docs folders, the knowledge
  base, the logo) into .git/info/exclude. Git then does not show them to your team. Use it
  after an install as a Claude Code plugin; \`install --local\` does it for a copy.

  --repo DIR   The repo. Default: the repo of the current folder.
  --off        Remove the mark and the exclude block. The files stay.`

export const command: Command = {
  name: 'local',
  usage: USAGE,
  summary: 'Keep the skillsaw files of this repo on this machine only. Options: --repo DIR, --off',
  run(argv, io) {
    const args = parseArgs(argv, { booleans: ['off'] })
    const repo = resolve(io.cwd, flag(args, 'repo') ?? '.')
    if (args.flags.off === true) {
      io.out(`Removed the skillsaw block from ${unmakeLocal(repo)}. Git shows the files again.`)
      return 0
    }
    const file = makeLocal(repo)
    for (const path of localPaths(repo)) io.out(path)
    io.out(`Local: git does not show these paths. The list is in ${file}.`)
    io.out('Next: tell your agent to do the configure skill. The config stays on this machine too.')
    return 0
  },
}
