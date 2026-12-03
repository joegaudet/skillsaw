import { UsageError } from './command'

export interface Args {
  positionals: string[]
  flags: Record<string, string | true>
}

/**
 * Splits command arguments into positionals and `--flags`.
 * A flag in `booleans` takes no value. All other flags take the next argument, or `--flag=value`.
 */
export function parseArgs(argv: string[], { booleans = [] }: { booleans?: string[] } = {}): Args {
  const out: Args = { positionals: [], flags: {} }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!
    if (!arg.startsWith('--') || arg === '--') {
      out.positionals.push(arg)
      continue
    }
    i = readFlag(argv, i, out, booleans)
  }
  return out
}

/** Reads the flag at `argv[i]` into `out`. Returns the index of the last argument that it used. */
function readFlag(argv: string[], i: number, out: Args, booleans: string[]): number {
  const arg = argv[i]!
  const eq = arg.indexOf('=')
  const name = arg.slice(2, eq === -1 ? undefined : eq)
  if (eq !== -1) {
    out.flags[name] = arg.slice(eq + 1)
    return i
  }
  if (booleans.includes(name)) {
    out.flags[name] = true
    return i
  }
  const value = argv[i + 1]
  if (value === undefined) throw new UsageError(`--${name} needs a value`)
  out.flags[name] = value
  return i + 1
}

/** The string value of a flag, or `undefined` when the flag is absent or boolean. */
export function flag(args: Args, name: string): string | undefined {
  const v = args.flags[name]
  return typeof v === 'string' ? v : undefined
}

/** The string value of a flag. Throws when the flag is absent. */
export function required(args: Args, name: string): string {
  const v = flag(args, name)
  if (v === undefined) throw new UsageError(`--${name} is necessary`)
  return v
}
