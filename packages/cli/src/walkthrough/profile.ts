import { isAbsolute, normalize } from 'node:path'
import { UsageError } from '../core/command'
import { loadConfig, saveConfig } from '../core/config'

export const SIGN_INS = ['none', 'steps', 'storage-state'] as const

/**
 * How the capture gets the app into a known state. It is the `walkthrough` section of
 * `.skillsaw/config.json`. It never holds a secret: a secret stays in an environment variable.
 */
export interface Profile {
  /** The address of the app. A `goto` of a step must be below it. */
  baseUrl: string
  /** The command that starts the app, as a program and its arguments. Empty: the user starts the app. */
  start: string[]
  /** How long `capture --start` waits for the base URL, in milliseconds. */
  startTimeout: number
  /** How long one action can take, in milliseconds. */
  actionTimeout: number
  /** How long one page load (`goto`) can take, in milliseconds. A dev server compiles on the first load. */
  navigationTimeout: number
  /**
   * The wait before each screenshot, for a step with no `settle`: `animations` (until no animation
   * runs), milliseconds, or 0 for no wait.
   */
  settle: number | 'animations'
  /** `steps`: the steps file signs in. `storage-state`: the capture loads the file that `storageState` names. */
  signIn: (typeof SIGN_INS)[number]
  /** Path of a Playwright storage state file, relative to the repo root. It has session cookies: git must ignore it. */
  storageState: string
  /** How to make the data that the flows need, as text for the reader and the agent. */
  seed: string
  viewportWidth: number
  viewportHeight: number
  deviceScale: number
  locale: string
}

export const DEFAULT_PROFILE: Profile = {
  baseUrl: '',
  start: [],
  startTimeout: 60_000,
  actionTimeout: 10_000,
  navigationTimeout: 60_000,
  settle: 'animations',
  signIn: 'none',
  storageState: '',
  seed: '',
  viewportWidth: 1280,
  viewportHeight: 800,
  deviceScale: 2,
  locale: 'en-US',
}

/** The viewport of the phone set. */
export const PHONE = { viewportWidth: 390, viewportHeight: 844 }

/** A word that only a shell reads: the command runs with no shell. */
const SHELL_WORD = /^(&&|\|\||[;|&]|[<>]{1,2})$|&&/
const SECRET_ARG = /(passw(or)?d|secret|token|api[-_]?key)\s*[=:]/i

const fail = (key: string, why: string): never => {
  throw new UsageError(`walkthrough profile: ${key} ${why}`)
}

type IntKey =
  | 'startTimeout'
  | 'actionTimeout'
  | 'navigationTimeout'
  | 'viewportWidth'
  | 'viewportHeight'
  | 'deviceScale'

const INT_LIMITS: [IntKey, number, number][] = [
  ['startTimeout', 1000, 600_000],
  ['actionTimeout', 500, 120_000],
  ['navigationTimeout', 1000, 600_000],
  ['viewportWidth', 320, 3840],
  ['viewportHeight', 320, 2160],
  ['deviceScale', 1, 3],
]

function checkBaseUrl(baseUrl: string): void {
  if (!baseUrl) return
  const url = URL.canParse(baseUrl) ? new URL(baseUrl) : undefined
  if (!url || !/^https?:$/.test(url.protocol))
    fail('baseUrl', 'must be an http or https URL, for example http://localhost:3000')
  else if (url.username || url.password || url.search)
    fail('baseUrl', 'must not have a user name, a password or a query')
}

function checkStart(start: unknown): void {
  if (!Array.isArray(start) || start.some(a => typeof a !== 'string' || !a))
    fail('start', 'must be a list: the program, then its arguments')
  const words = start as string[]
  const shell = words.find(a => SHELL_WORD.test(a)) ?? (words[0] === 'cd' ? 'cd' : undefined)
  if (shell) {
    fail(
      'start',
      `has \`${shell}\`, but the start command is one program and its arguments, with no shell. Put the commands in a script file of the repo and use that file as the start command`,
    )
  }
  if (words.some(a => SECRET_ARG.test(a)))
    fail('start', 'must not have a secret; put the secret in an environment variable')
}

function checkStorageState(p: Profile): void {
  if (!SIGN_INS.includes(p.signIn)) fail('signIn', `must be one of ${SIGN_INS.join(', ')}`)
  if (typeof p.storageState !== 'string' || typeof p.seed !== 'string')
    fail('storageState and seed', 'must be text')
  const state = normalize(p.storageState)
  if (p.storageState && (isAbsolute(state) || state.startsWith('..')))
    fail('storageState', 'must be a path inside the repo')
  if (p.signIn === 'storage-state' && !p.storageState)
    fail('storageState', 'is necessary when signIn is storage-state')
}

/** The longest `settle` and the longest `wait` action, in milliseconds. */
export const MAX_WAIT = 10_000

/** True for a good `settle` of the profile or of a step: `animations`, or 0 to `MAX_WAIT` milliseconds. */
export const isSettle = (v: unknown): v is number | 'animations' =>
  v === 'animations' || (typeof v === 'number' && v >= 0 && v <= MAX_WAIT)

function check(p: Profile): Profile {
  if (!isSettle(p.settle))
    fail('settle', `must be "animations", or 0 to ${MAX_WAIT} milliseconds (0: no wait)`)
  checkBaseUrl(p.baseUrl)
  checkStart(p.start)
  checkStorageState(p)
  for (const [key, min, max] of INT_LIMITS) {
    if (!(Number.isInteger(p[key]) && p[key] >= min && p[key] <= max))
      fail(key, `must be a whole number from ${min} to ${max}`)
  }
  if (typeof p.locale !== 'string' || !/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(p.locale))
    fail('locale', 'must be a locale such as en-US')
  return p
}

const section = (root: string): Record<string, unknown> | undefined => {
  const raw = loadConfig(root).raw.walkthrough
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : undefined
}

/** Reads the profile of the repo at `root`, with a default for each key that is absent. */
export function loadProfile(root: string): Profile & { exists: boolean } {
  const raw = section(root)
  // The video settings are in the same section, but they are not a capture profile.
  const keys = Object.keys(raw ?? {}).filter(k => k !== 'video' && k !== 'pronunciations')
  return { ...check({ ...DEFAULT_PROFILE, ...raw } as Profile), exists: keys.length > 0 }
}

/** Merges `patch` into the profile. It checks the result before it writes. */
export function saveProfile(root: string, patch: Partial<Profile>): Profile {
  const next = check({ ...DEFAULT_PROFILE, ...section(root), ...patch } as Profile)
  saveConfig(root, { walkthrough: patch })
  return next
}
