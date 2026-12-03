import { parseArgs } from '../core/args'
import type { Command } from '../core/command'
import { hints, hookOutput } from '../quality/hints'
import { realRun, type Run } from '../quality/run'

const USAGE = `skillsaw hints <file>…
skillsaw hints --hook

  <file>…   Print the structure hints for the lines of each file that changed since HEAD.
  --hook    Read a Claude Code PostToolUse event from the standard input and print the hook answer.

The command gives advice only. The exit code is always 0, and an error prints nothing.`

/** The `hints` command with a given tool runner. Tests give recorded tool output. */
export function hintsCommand(run: Run): Command {
  return {
    name: 'hints',
    summary:
      'Advisory structure hints on the lines that you just changed: hints <file>… | hints --hook (never blocks)',
    usage: USAGE,
    run(argv, io) {
      // Advice only: each failure gives no output, and the exit code is always 0.
      try {
        const args = parseArgs(argv, { booleans: ['hook'] })
        const out = args.flags.hook
          ? hookOutput(io.stdin?.() ?? '', io.cwd, run)
          : hints(io.cwd, args.positionals, run)
        if (out) io.out(out)
      } catch {
        return 0
      }
      return 0
    },
  }
}

export const command: Command = hintsCommand(realRun)
