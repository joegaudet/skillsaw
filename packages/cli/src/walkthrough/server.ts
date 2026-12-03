import { spawn } from 'node:child_process'
import { connect } from 'node:net'
import { UsageError } from '../core/command'

const sleep = (ms: number) => new Promise(done => setTimeout(done, ms))

/** True when a process listens on the host and the port of `url`. */
function listens(url: string): Promise<boolean> {
  const { hostname, port, protocol } = new URL(url)
  return new Promise(done => {
    const socket = connect({
      host: hostname.replace(/^\[|\]$/g, ''),
      port: Number(port) || (protocol === 'https:' ? 443 : 80),
    })
    const end = (open: boolean) => {
      socket.destroy()
      done(open)
    }
    socket.setTimeout(1000, () => end(false))
    socket.on('connect', () => end(true)).on('error', () => end(false))
  })
}

/** Waits until nothing listens at `url`. Returns false when the port is still in use after `limit` ms. */
async function portFree(url: string, limit: number): Promise<boolean> {
  for (const end = Date.now() + limit; Date.now() < end; await sleep(100)) {
    if (!(await listens(url))) return true
  }
  return false
}

/** Sends `signal` to the process group of `pid` (POSIX), so that it also gets each child of a script runner. */
function signalTree(pid: number, signal: NodeJS.Signals, group: boolean): void {
  try {
    process.kill(group ? -pid : pid, signal)
  } catch {
    // The processes stopped before the signal.
  }
}

/**
 * Starts the app with `command` (a program and its arguments, no shell) and waits until `url`
 * answers. Returns the function that stops the app: it stops the whole process tree and returns
 * when the port of `url` is free, so that a second start can use the port at once.
 *
 * @throws UsageError when the command does not start, stops early, or `url` does not answer in `timeout` ms.
 */
export async function startApp(
  command: string[],
  cwd: string,
  url: string,
  timeout: number,
): Promise<() => Promise<void>> {
  const [program, ...args] = command
  if (!program)
    throw new UsageError(
      'the profile has no start command; run `skillsaw walkthrough profile set --start-command …`',
    )
  // A new process group, so that the stop also gets the children of a script runner such as npm.
  const group = process.platform !== 'win32'
  const child = spawn(program, args, { cwd, stdio: 'ignore', detached: group })
  let ended: string | undefined
  const exit = new Promise<void>(done => {
    child.on('error', e => done(void (ended = `did not start: ${e.message}`)))
    child.on('exit', code => done(void (ended ??= `stopped with exit code ${code}`)))
  })
  let started = false
  const stop = async () => {
    if (!child.pid) return
    // The direct child can be gone while its children (the real server) still run: signal the group.
    signalTree(child.pid, 'SIGTERM', group)
    await exit
    if (!started || (await portFree(url, 5000))) return
    signalTree(child.pid, 'SIGKILL', group)
    await portFree(url, 2000)
  }
  const name = command.join(' ')
  const end = Date.now() + timeout
  while (Date.now() < end) {
    if (ended !== undefined) throw new UsageError(`the start command \`${name}\` ${ended}`)
    const up = await fetch(url, { signal: AbortSignal.timeout(2000) }).then(
      () => true,
      () => false,
    )
    if (up) return ((started = true), stop)
    await Promise.race([sleep(250), exit])
  }
  await stop()
  throw new UsageError(
    `the start command \`${name}\` ran, but ${url} did not answer in ${timeout} ms`,
  )
}
