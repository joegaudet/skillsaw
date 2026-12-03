import type { IO } from './command'

/**
 * Prints the result of the check of one page, in the form of each `check` command:
 * `<file>: ok`, or `<file>: N problems` and one indented line for each problem.
 * Returns true when the page has a problem.
 */
export function printCheck(io: IO, file: string, errors: string[]): boolean {
  io.out(
    `${file}: ${errors.length ? `${errors.length} ${errors.length === 1 ? 'problem' : 'problems'}` : 'ok'}`,
  )
  for (const e of errors) io.out(`  - ${e}`)
  return errors.length > 0
}
