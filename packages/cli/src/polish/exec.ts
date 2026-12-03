import { spawnSync } from 'node:child_process'

/**
 * Runs git or gh with an argument list and no shell, and gives `input` on the standard input.
 * `env` goes over the environment of the process. Returns `null` when the program is absent.
 * Tests give a fake.
 */
export type Exec = (
  cmd: string,
  args: string[],
  input?: string,
  env?: Record<string, string>,
) => { code: number; stdout: string; stderr: string } | null

export const realExec: Exec = (cmd, args, input, env) => {
  const r = spawnSync(cmd, args, {
    input,
    ...(env ? { env: { ...process.env, ...env } } : {}),
    encoding: 'utf8',
    timeout: 120_000,
    maxBuffer: 256 * 1024 * 1024,
  })
  return r.error || r.status === null
    ? null
    : { code: r.status, stdout: r.stdout, stderr: r.stderr }
}
