import { existsSync, mkdtempSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Engine } from '../../../src/walkthrough/video/engines'
import type { Spoken } from '../../../src/walkthrough/video/narration'
import type { Deps } from '../../../src/walkthrough/video/run'
import type { VideoSettings } from '../../../src/walkthrough/video/settings'
import { chooseVoice, makeAudio, makeSamples } from '../../../src/walkthrough/video/voice'
import { pcmToWav } from '../../../src/walkthrough/video/wav'

/** An engine that speaks one second for each word, and counts its calls. */
function fake(
  name: Engine['name'],
  o: { problem?: string; voices?: string[]; host?: string } = {},
) {
  const spoken: string[] = []
  const engine: Engine & { spoken: string[] } = {
    name,
    host: o.host,
    spoken,
    problem: async () => o.problem ?? '',
    voices: async () =>
      (o.voices ?? ['v1', 'v2', 'v3', 'v4', 'v5']).map(id => ({
        id,
        language: 'en_US',
        installed: true,
      })),
    speak: async text => {
      spoken.push(text)
      return pcmToWav(Buffer.alloc(8000 * 2 * text.split(' ').length), 8000)
    },
  }
  return engine
}

const settings = (over: Partial<VideoSettings> = {}): VideoSettings => ({
  engine: '',
  voice: '',
  model: '',
  aids: { pointer: true, highlight: true, zoom: true, bar: true },
  cards: true,
  pause: 600,
  cloudConsent: [],
  pronunciations: {},
  ...over,
})

const d = {} as Deps

describe('chooseVoice', () => {
  it('uses Piper by default, with its first voice of the language', async () => {
    const engines = { piper: fake('piper'), system: fake('system') }
    const c = await chooseVoice(settings(), 'en-US', d, engines)
    expect([c.engine.name, c.voice, c.note]).toEqual(['piper', 'v1', ''])
  })

  it('falls back to the system voice when Piper is not ready, and says so', async () => {
    const engines = {
      piper: fake('piper', { problem: 'Piper is not installed.' }),
      system: fake('system'),
    }
    const c = await chooseVoice(settings(), 'en-US', d, engines)
    expect(c.engine.name).toBe('system')
    expect(c.note).toMatch(
      /Piper is not ready \(Piper is not installed.\); the system voice makes the audio/,
    )
    // No Piper voice for the language is the same.
    const noVoice = { piper: fake('piper', { voices: [] }), system: fake('system') }
    expect((await chooseVoice(settings(), 'en-US', d, noVoice)).engine.name).toBe('system')
  })

  it('uses the engine and the voice of the profile, and stops when that engine is not ready', async () => {
    const engines = {
      system: fake('system'),
      piper: fake('piper', { problem: 'Piper is not installed.' }),
    }
    const c = await chooseVoice(settings({ engine: 'system', voice: 'v3' }), 'en-US', d, engines)
    expect([c.engine.name, c.voice]).toEqual(['system', 'v3'])
    await expect(chooseVoice(settings({ engine: 'piper' }), 'en-US', d, engines)).rejects.toThrow(
      'Piper is not installed.',
    )
  })

  it('refuses a cloud engine with no consent, and names what goes where', async () => {
    const engines = { openai: fake('openai', { host: 'api.openai.com' }) }
    await expect(chooseVoice(settings({ engine: 'openai' }), 'en-US', d, engines)).rejects.toThrow(
      /sends the narration text.*to api\.openai\.com.*walkthrough voice consent openai/s,
    )
    const ok = settings({
      engine: 'openai',
      cloudConsent: [{ engine: 'openai', who: 'Sam', date: '2026-12-01' }],
    })
    expect((await chooseVoice(ok, 'en-US', d, engines)).engine.name).toBe('openai')
  })
})

const items: Spoken[] = [
  { kind: 'intro', index: -1, title: 'Start', text: 'Welcome to Lumen.' },
  { kind: 'step', index: 0, title: 'Save', text: 'Select Save.' },
]

describe('makeAudio', () => {
  it('makes each text one time, and again only when its text or voice changes', async () => {
    const cache = mkdtempSync(join(tmpdir(), 'skillsaw-cache-'))
    const engine = fake('system')
    const choice = { engine, voice: 'v1', model: '', note: '' }
    const words = { Lumen: 'Loo men' }
    const first = await makeAudio(items, choice, { cache, words })
    expect(engine.spoken).toEqual(['Welcome to Loo men.', 'Select Save.'])
    expect(first.map(c => c.seconds)).toEqual([4, 2])
    expect(first.every(c => c.made)).toBe(true)

    const again = await makeAudio(items, choice, { cache, words })
    expect(engine.spoken).toHaveLength(2)
    expect(again.map(c => c.made)).toEqual([false, false])

    await makeAudio([items[0]!, { ...items[1]!, text: 'Select Save now.' }], choice, {
      cache,
      words,
    })
    expect(engine.spoken.slice(2)).toEqual(['Select Save now.'])
    await makeAudio(items, { ...choice, voice: 'v2' }, { cache, words })
    expect(engine.spoken).toHaveLength(5)
    expect(readdirSync(cache).filter(f => f.endsWith('.wav'))).toHaveLength(5)
  })
})

describe('makeSamples', () => {
  it('makes one sample for each of the first four installed voices', async () => {
    const out = mkdtempSync(join(tmpdir(), 'skillsaw-samples-'))
    const engine = fake('system')
    const files = await makeSamples(
      { engine, voice: '', model: '', note: '' },
      { language: 'en-US', text: 'Select Save.', out, words: {} },
    )
    expect(files.map(f => f.voice)).toEqual(['v1', 'v2', 'v3', 'v4'])
    expect(files.every(f => existsSync(f.file))).toBe(true)
    expect(files[0]!.file).toBe(join(out, '1-v1.wav'))
  })
})
