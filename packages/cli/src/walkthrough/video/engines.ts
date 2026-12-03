// The local speech engines: the system voice and Piper. The cloud engines are in `cloud.ts`.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { call, findProgram, runOrThrow, type Deps } from './run'
import type { EngineName } from './settings'

export interface Voice {
  id: string
  /** The locale of the voice, for example `en_US` or `en`. */
  language: string
  /** False: the voice must be installed first (`note` says how). */
  installed: boolean
  note?: string
}

/** One speech engine. Each returns WAV bytes, so the length of each audio file is known. */
export interface Engine {
  name: EngineName
  /** The host that gets the text, for a cloud engine. A local engine sends nothing. */
  host?: string
  /** '' when the engine can speak now, or what is missing and what to do. */
  problem(): Promise<string>
  /** The voices for a locale such as `en-US`: the voices of its region first. */
  voices(language: string): Promise<Voice[]>
  speak(text: string, voice: string, model: string): Promise<Buffer>
  /** The phonemes that the engine says for the text. Only Piper can print them. */
  phonemes?(text: string, voice: string): Promise<string>
}

/** `en-US` → `en`, `US`. */
export const localeParts = (locale: string) => {
  const [lang = '', region = ''] = locale.replace('_', '-').split('-')
  return { lang: lang.toLowerCase(), region: region.toUpperCase() }
}

/** The voices of the language of `locale`; the voices of its region first. */
export function forLocale<V extends { language: string }>(voices: V[], locale: string): V[] {
  const { lang, region } = localeParts(locale)
  const mine = voices.filter(v => localeParts(v.language).lang === lang)
  const exact = (v: V) => (localeParts(v.language).region === region ? 0 : 1)
  return [...mine].sort((a, b) => exact(a) - exact(b))
}

/** Writes the text to a file in a new temp folder, runs `make` with the paths, and reads the WAV. */
async function viaFiles(
  d: Deps,
  text: string,
  make: (input: string, out: string) => Promise<unknown>,
) {
  const dir = mkdtempSync(join(d.tmp, 'skillsaw-voice-'))
  try {
    writeFileSync(join(dir, 'text.txt'), text)
    await make(join(dir, 'text.txt'), join(dir, 'out.wav'))
    return readFileSync(join(dir, 'out.wav'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const SAY_LINE = /^(.+?)\s+([a-z]{2,3}_[A-Z0-9]+)\s+#/
/** The natural voices of macOS: first in the list. */
const SAY_GOOD = [
  'Samantha',
  'Daniel',
  'Karen',
  'Moira',
  'Tessa',
  'Rishi',
  'Anna',
  'Thomas',
  'Amélie',
  'Mónica',
  'Paulina',
  'Alice',
  'Xander',
  'Luciana',
]
/** The novelty voices of macOS: last in the list. They are not for a help video. */
const SAY_NOVELTY = [
  'Albert',
  'Bad News',
  'Bahh',
  'Bells',
  'Boing',
  'Bubbles',
  'Cellos',
  'Fred',
  'Good News',
  'Jester',
  'Junior',
  'Kathy',
  'Organ',
  'Ralph',
  'Superstar',
  'Trinoids',
  'Whisper',
  'Wobble',
  'Zarvox',
]
/** The rank of a voice by its name, with no language in brackets: "Samantha (English (US))" is "Samantha". */
function sayRank(id: string): number {
  const name = id.replace(/\s*\(.*$/, '')
  return SAY_GOOD.includes(name) ? 0 : SAY_NOVELTY.includes(name) ? 2 : 1
}

/** macOS `say`. */
function macVoice(d: Deps, say: string): Omit<Engine, 'name' | 'problem'> {
  return {
    async voices(language) {
      const out = (await runOrThrow(d, say, ['-v', '?'])).toString()
      // `say` can list a voice two times.
      const lines = [...new Set(out.split('\n'))]
      const all = lines.flatMap(line => {
        const m = SAY_LINE.exec(line)
        return m ? [{ id: m[1]!.trim(), language: m[2]!, installed: true }] : []
      })
      const { region } = localeParts(language)
      const key = (v: Voice) => (localeParts(v.language).region === region ? 0 : 10) + sayRank(v.id)
      return forLocale(all, language).sort((x, y) => key(x) - key(y))
    },
    speak: (text, voice) =>
      viaFiles(d, text, (input, out) =>
        runOrThrow(d, say, [
          '-v',
          voice,
          '-o',
          out,
          '--file-format=WAVE',
          '--data-format=LEI16@22050',
          '-f',
          input,
        ]),
      ),
  }
}

/** Linux `espeak-ng`. Its voice is a language, for example `en-us`. */
function espeakVoice(d: Deps, espeak: string): Omit<Engine, 'name' | 'problem'> {
  return {
    voices: async language => {
      const { lang, region } = localeParts(language)
      const id = region ? `${lang}-${region.toLowerCase()}` : lang
      return [{ id, language, installed: true }]
    },
    speak: (text, voice) =>
      viaFiles(d, text, (input, out) =>
        runOrThrow(d, espeak, ['-v', voice, '-w', out, '-f', input]),
      ),
  }
}

/** The voice of the operating system: `say` on macOS, `espeak-ng` on Linux. Windows is not supported. */
const SYSTEM: Partial<
  Record<NodeJS.Platform, { program: string; install: string; impl: typeof macVoice }>
> = {
  darwin: { program: 'say', install: 'it is a part of macOS', impl: macVoice },
  linux: { program: 'espeak-ng', install: 'sudo apt-get install espeak-ng', impl: espeakVoice },
}

/** The program of the system voice on this OS, its path, and what is missing. */
function systemProgram(d: Deps) {
  const sys = SYSTEM[d.platform]
  if (!sys)
    return { problem: `the system voice is not supported on ${d.platform}; use the piper engine` }
  const path = findProgram(sys.program, d.env, d.platform)
  if (!path) return { problem: `${sys.program} is not installed; install it: ${sys.install}` }
  return { problem: '', impl: sys.impl(d, path) }
}

export function systemEngine(d: Deps): Engine {
  const not = (why: string) => async () => {
    throw new Error(why)
  }
  const { problem, impl } = systemProgram(d)
  return {
    name: 'system',
    problem: async () => problem,
    voices: impl?.voices ?? not(problem),
    speak: impl?.speak ?? not(problem),
  }
}

// ---------- Piper ----------

/** The folder of the Piper voices: outside the repo, because one voice is about 60 MB. */
export function piperVoiceDir(d: Deps): string {
  return (
    d.env.SKILLSAW_PIPER_VOICES ||
    join(d.env.XDG_DATA_HOME || join(d.home, '.local', 'share'), 'skillsaw', 'piper-voices')
  )
}

const PIPER_VOICE = /^([a-z]{2,3})_([A-Z]{2})-([a-z0-9_]+)-(x_low|low|medium|high)$/
/** The default Piper voice: the first installed voice when the profile names no voice. */
export const PIPER_DEFAULT = 'en_US-ryan-medium'
/** Good voices of the Piper voices repository, for each language. `voice list` shows them. */
const PIPER_CATALOGUE = [
  PIPER_DEFAULT,
  'en_US-lessac-medium',
  'en_US-amy-medium',
  'en_US-hfc_female-medium',
  'en_GB-alan-medium',
  'en_GB-jenny_dioco-medium',
  'en_GB-northern_english_male-medium',
  'de_DE-thorsten-medium',
  'de_DE-eva_k-x_low',
  'fr_FR-siwis-medium',
  'fr_FR-upmc-medium',
  'es_ES-davefx-medium',
  'es_MX-claude-high',
  'it_IT-paola-medium',
  'nl_NL-mls-medium',
  'pt_BR-faber-medium',
]
export const INSTALL_PIPER = 'pipx install piper-tts (or: python3 -m pip install piper-tts)'
const installCommand = (voice: string) => `npx @skillsaw/cli walkthrough voice install ${voice}`

function installedPiper(d: Deps): string[] {
  const dir = piperVoiceDir(d)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter(f => f.endsWith('.onnx') && existsSync(join(dir, `${f}.json`)))
    .map(f => f.slice(0, -'.onnx'.length))
    .sort()
    .sort((a, b) => Number(b === PIPER_DEFAULT) - Number(a === PIPER_DEFAULT))
}

const piperLocale = (voice: string) => voice.split('-')[0]!

/**
 * The phonemes in the debug output of Piper: `phonemes=[['w', 'ˈ', ...]]` for each sentence. Each
 * item is one phoneme as Python writes it, in single or double quotes.
 */
export function piperPhonemes(stderr: string): string {
  const lists = [...stderr.matchAll(/phonemes=(\[\[.*\]\])/g)].map(m =>
    [...m[1]!.matchAll(/'((?:[^'\\]|\\.)*)'|"([^"]*)"/g)].map(q => q[1] ?? q[2]).join(''),
  )
  return lists.join(' ')
}

export function piperEngine(d: Deps): Engine {
  const bin = d.env.SKILLSAW_PIPER || findProgram('piper', d.env, d.platform)
  const model = (voice: string) => {
    const file = join(piperVoiceDir(d), `${voice}.onnx`)
    if (!existsSync(file))
      throw new Error(`the Piper voice ${voice} is not installed; ${installCommand(voice)}`)
    return file
  }
  return {
    name: 'piper',
    problem: async () =>
      bin && existsSync(bin)
        ? ''
        : `Piper is not installed. Install it: ${INSTALL_PIPER}. Or set SKILLSAW_PIPER to the piper program.`,
    async voices(language) {
      const have = installedPiper(d)
      const more = PIPER_CATALOGUE.filter(v => !have.includes(v)).map(v => ({
        id: v,
        language: piperLocale(v),
        installed: false,
        note: `not installed; ${installCommand(v)}`,
      }))
      const mine = have.map(v => ({ id: v, language: piperLocale(v), installed: true }))
      return [...forLocale(mine, language), ...forLocale(more, language)]
    },
    async speak(text, voice) {
      const m = model(voice)
      return viaFiles(d, '', (_, out) => runOrThrow(d, bin!, ['-m', m, '-f', out], { input: text }))
    },
    // Piper writes the phonemes only in its debug output, on stderr. The audio goes to a temp file.
    async phonemes(text, voice) {
      const m = model(voice)
      let stderr = ''
      await viaFiles(d, '', async (_, out) => {
        const r = await d.run(bin!, ['-m', m, '--debug', '-f', out], { input: text })
        if (r.code !== 0)
          throw new Error(`piper failed (exit code ${r.code}): ${r.stderr.trim().slice(0, 400)}`)
        stderr = r.stderr
        writeFileSync(out, '')
      })
      return piperPhonemes(stderr)
    },
  }
}

/** The address of one file of a voice in the Piper voices repository (as `piper.download_voices` of piper-tts 1.8 has it). */
export function piperUrl(voice: string, ext: '.onnx' | '.onnx.json'): string {
  const m = PIPER_VOICE.exec(voice)!
  const [, lang, region, name, quality] = m
  return `https://huggingface.co/rhasspy/piper-voices/resolve/main/${lang}/${lang}_${region}/${name}/${quality}/${voice}${ext}?download=true`
}

/**
 * Downloads a Piper voice (the model and its config) into the voice folder. Only `walkthrough voice
 * install` calls it: the CLI never downloads a voice with no command of the user. Returns the model path.
 */
export async function installPiperVoice(d: Deps, voice: string): Promise<string> {
  if (!PIPER_VOICE.test(voice))
    throw new Error(`"${voice}" is not a Piper voice name such as ${PIPER_DEFAULT}`)
  const dir = piperVoiceDir(d)
  mkdirSync(dir, { recursive: true })
  for (const ext of ['.onnx.json', '.onnx'] as const) {
    // A model is about 60 MB: the download gets 10 minutes.
    const res = await call(d, piperUrl(voice, ext), { method: 'GET', timeout: 600_000 })
    const part = join(dir, `${voice}${ext}.part`)
    writeFileSync(part, Buffer.from(await res.arrayBuffer()))
    renameSync(part, join(dir, `${voice}${ext}`))
  }
  return join(dir, `${voice}.onnx`)
}
