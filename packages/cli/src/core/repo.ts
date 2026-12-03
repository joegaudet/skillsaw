import { execFileSync } from 'node:child_process'

/** The top folder of the git repo that contains `start`, or `start` when it is not in a repo. */
export function repoRoot(start: string): string {
  try {
    const out = execFileSync('git', ['-C', start, 'rev-parse', '--show-toplevel'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return out.trim() || start
  } catch {
    return start
  }
}

export const DATE = /^\d{4}-\d{2}-\d{2}$/
export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** The date of `d` as YYYY-MM-DD, in local time. With no `d`: today. */
export function today(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
