// The cloud speech engines. Each is opt-in: the CLI uses one only when the profile names it and a
// person gave consent (`walkthrough voice consent`). The key comes from an environment variable only.
//
// From the official API references (checked 2026-12):
// - OpenAI: POST https://api.openai.com/v1/audio/speech, `Authorization: Bearer`, JSON
//   { model, input (4096 characters at most), voice, response_format: "wav" }.
// - ElevenLabs: POST https://api.elevenlabs.io/v1/text-to-speech/{voice_id}?output_format=pcm_24000,
//   header `xi-api-key`, JSON { text, model_id }. GET https://api.elevenlabs.io/v2/voices lists the voices.
import { UsageError } from '../../core/command'
import type { Engine, Voice } from './engines'
import { forLocale, localeParts } from './engines'
import { call, type Deps } from './run'
import { pcmToWav } from './wav'

const OPENAI = 'https://api.openai.com/v1/audio/speech'
/** The built-in voices of the OpenAI speech API. Each speaks each language. */
const OPENAI_VOICES = [
  'coral',
  'alloy',
  'ash',
  'ballad',
  'cedar',
  'echo',
  'fable',
  'marin',
  'nova',
  'onyx',
  'sage',
  'shimmer',
  'verse',
]
export const OPENAI_MODEL = 'gpt-4o-mini-tts'

const ELEVEN = 'https://api.elevenlabs.io'
export const ELEVEN_MODEL = 'eleven_multilingual_v2'
const ELEVEN_RATE = 24_000

const keyProblem = (d: Deps, name: string) =>
  d.env[name]
    ? ''
    : `the environment variable ${name} has no value; set it in the shell (never in a file)`

function needKey(d: Deps, name: string): string {
  const key = d.env[name]
  if (!key) throw new UsageError(keyProblem(d, name))
  return key
}

export function openaiEngine(d: Deps): Engine {
  return {
    name: 'openai',
    host: 'api.openai.com',
    problem: async () => keyProblem(d, 'OPENAI_API_KEY'),
    voices: async language =>
      OPENAI_VOICES.map(id => ({ id, language, installed: true, note: 'speaks each language' })),
    async speak(text, voice, model) {
      const key = needKey(d, 'OPENAI_API_KEY')
      const body = { model: model || OPENAI_MODEL, input: text, voice, response_format: 'wav' }
      const res = await call(d, OPENAI, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        secret: key,
      })
      return Buffer.from(await res.arrayBuffer())
    },
  }
}

interface ElevenVoice {
  voice_id: string
  name?: string
  labels?: Record<string, string>
  verified_languages?: { language: string }[]
}

/** The languages of an ElevenLabs voice: its verified languages and its `language` label. */
const elevenLanguages = (v: ElevenVoice) => [
  ...(v.verified_languages ?? []).map(l => l.language),
  ...(v.labels?.language ? [v.labels.language] : []),
]

export function elevenlabsEngine(d: Deps): Engine {
  const headers = (key: string) => ({ 'xi-api-key': key, 'Content-Type': 'application/json' })
  return {
    name: 'elevenlabs',
    host: 'api.elevenlabs.io',
    problem: async () => keyProblem(d, 'ELEVENLABS_API_KEY'),
    async voices(language) {
      const key = needKey(d, 'ELEVENLABS_API_KEY')
      const res = await call(d, `${ELEVEN}/v2/voices?page_size=100`, {
        headers: headers(key),
        secret: key,
      })
      const { voices } = (await res.json()) as { voices: ElevenVoice[] }
      const { lang } = localeParts(language)
      const mine: Voice[] = voices
        .filter(v => elevenLanguages(v).some(l => localeParts(l).lang === lang))
        .map(v => ({ id: v.voice_id, language: lang, installed: true, note: v.name }))
      return forLocale(mine, language)
    },
    async speak(text, voice, model) {
      const key = needKey(d, 'ELEVENLABS_API_KEY')
      const url = `${ELEVEN}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=pcm_${ELEVEN_RATE}`
      const res = await call(d, url, {
        method: 'POST',
        headers: headers(key),
        body: JSON.stringify({ text, model_id: model || ELEVEN_MODEL }),
        secret: key,
      })
      return pcmToWav(Buffer.from(await res.arrayBuffer()), ELEVEN_RATE)
    },
  }
}
