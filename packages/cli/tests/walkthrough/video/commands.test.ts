import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { main } from '../../../src/cli'
import { doctorLines } from '../../../src/walkthrough/video/commands'
import { prepareVideo } from '../../../src/walkthrough/video/produce'
import { parseSteps } from '../../../src/walkthrough/steps'
import type { Deps } from '../../../src/walkthrough/video/run'

function bin(...names: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'skillsaw-bin-'))
  for (const name of names) {
    writeFileSync(join(dir, name), '#!/bin/sh\n')
    chmodSync(join(dir, name), 0o755)
  }
  return dir
}

const deps = (env: Record<string, string>): Deps => ({
  // `say -v ?` gives one voice.
  run: async () => ({
    code: 0,
    stdout: Buffer.from('Samantha            en_US    # Hello!\n'),
    stderr: '',
  }),
  http: async () => new Response(''),
  env,
  platform: 'darwin',
  home: mkdtempSync(join(tmpdir(), 'skillsaw-home-')),
  tmp: tmpdir(),
})

describe('walkthrough doctor', () => {
  it('lists ffmpeg, Playwright and each engine, with what to do', async () => {
    const root = mkdtempSync(join(tmpdir(), 'skillsaw-doc-'))
    const { lines, ok } = await doctorLines(root, deps({ PATH: bin('say') }))
    const text = lines.join('\n')
    expect(ok).toBe(false)
    expect(text).toMatch(/^ffmpeg: missing; install it: brew install ffmpeg$/m)
    expect(text).toMatch(/^playwright: ok /m)
    expect(text).toMatch(/^system: ok/m)
    expect(text).toMatch(
      /^piper: missing; Piper is not installed. Install it: pipx install piper-tts/m,
    )
    expect(text).toMatch(/^openai: not set; the environment variable OPENAI_API_KEY has no value/m)
    expect(text).toMatch(/^elevenlabs: not set; /m)
    expect(text).toMatch(/^video voice: the system engine/m)
  })

  it('is ok with ffmpeg and a local engine', async () => {
    const root = mkdtempSync(join(tmpdir(), 'skillsaw-doc-'))
    const { ok, lines } = await doctorLines(
      root,
      deps({ PATH: bin('say', 'ffmpeg'), OPENAI_API_KEY: 'sk-x' }),
    )
    expect(ok).toBe(true)
    expect(lines.join('\n')).toMatch(
      /^openai: key set; no consent in this repo: npx @skillsaw\/cli walkthrough voice consent openai$/m,
    )
    expect(lines.join('\n')).not.toContain('sk-x')
  })
})

describe('walkthrough voice', () => {
  const run = async (cwd: string, ...argv: string[]) => {
    const out: string[] = []
    const err: string[] = []
    const code = await main(['walkthrough', 'voice', ...argv], {
      cwd,
      out: l => out.push(l),
      err: l => err.push(l),
    })
    return { code, out: out.join('\n'), err: err.join('\n') }
  }
  const config = (cwd: string) =>
    JSON.parse(readFileSync(join(cwd, '.skillsaw/config.json'), 'utf8'))

  it('saves the engine and the voice, a pronunciation, and the consent for a cloud engine', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-voice-'))
    expect((await run(cwd, 'set', '--engine', 'system', '--voice', 'Samantha')).code).toBe(0)
    expect((await run(cwd, 'say', 'Lumen', 'Loo men')).code).toBe(0)
    const consent = await run(cwd, 'consent', 'openai', '--who', 'Sam Rivera')
    expect(consent.code).toBe(0)
    expect(consent.out).toMatch(/narration text .* goes to api\.openai\.com/)
    const c = config(cwd).walkthrough
    expect(c.video).toMatchObject({ engine: 'system', voice: 'Samantha' })
    expect(c.pronunciations).toEqual({ Lumen: 'Loo men' })
    expect(c.video.cloudConsent).toEqual([
      { engine: 'openai', who: 'Sam Rivera', date: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) },
    ])
  })

  it('says that the system voice cannot print phonemes', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-voice-'))
    const r = await run(cwd, 'phonemes', 'Welcome to Lumen.', '--engine', 'system')
    expect(r.code).toBe(2)
    expect(r.err).toMatch(/the system engine cannot print phonemes: not supported/)
    expect((await run(cwd, 'phonemes')).code).toBe(2)
  })

  it('refuses consent for a local engine and an engine that is not known', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-voice-'))
    expect((await run(cwd, 'consent', 'piper', '--who', 'Sam')).code).toBe(2)
    expect((await run(cwd, 'set', '--engine', 'festival')).code).toBe(2)
  })
})

describe('walkthrough video set', () => {
  const run = async (cwd: string, ...argv: string[]) =>
    main(['walkthrough', 'video', 'set', ...argv], { cwd, out: () => {}, err: () => {} })
  const video = (cwd: string) =>
    JSON.parse(readFileSync(join(cwd, '.skillsaw/config.json'), 'utf8')).walkthrough.video

  it('saves the aids that are on, the cards and the pause', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-video-'))
    expect(await run(cwd, '--aids', 'pointer,bar', '--no-cards', '--pause', '900')).toBe(0)
    expect(video(cwd)).toEqual({
      aids: { pointer: true, highlight: false, zoom: false, bar: true },
      cards: false,
      pause: 900,
    })
    expect(await run(cwd, '--cards')).toBe(0)
    expect(video(cwd).cards).toBe(true)
  })

  it('refuses an aid that is not known, a bad pause and no flag', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-video-'))
    const err: string[] = []
    const set = (...argv: string[]) =>
      main(['walkthrough', 'video', 'set', ...argv], { cwd, out: () => {}, err: l => err.push(l) })
    expect(await set('--aids', 'pointer,sparkles')).toBe(2)
    expect(await set('--pause', '99999')).toBe(2)
    expect(await set()).toBe(2)
    expect(err.join('\n')).toMatch(/not known: sparkles/)
    expect(err.join('\n')).toMatch(/video.pause must be 0 to 5000/)
    expect(err.join('\n')).toMatch(/needs --aids, --cards, --no-cards or --pause/)
  })
})

describe('prepareVideo', () => {
  it('stops before the recording, with the install command, when ffmpeg is not on PATH', async () => {
    const root = mkdtempSync(join(tmpdir(), 'skillsaw-prep-'))
    const file = parseSteps(JSON.stringify({ audience: 'users', video: {}, steps: [] }))
    const run = { root, dir: root, file, title: 'T', locale: 'en-US', log: () => {} }
    await expect(prepareVideo({ ...run, d: deps({ PATH: bin('say') }) })).rejects.toThrow(
      'the video needs ffmpeg, and it is not on PATH. Install it: brew install ffmpeg',
    )
    // With ffmpeg, a steps file with no video section is the next problem.
    const plain = parseSteps(JSON.stringify({ audience: 'users', steps: [] }))
    await expect(
      prepareVideo({ ...run, file: plain, d: deps({ PATH: bin('say', 'ffmpeg') }) }),
    ).rejects.toThrow(/steps.json has no "video" section/)
  })
})
