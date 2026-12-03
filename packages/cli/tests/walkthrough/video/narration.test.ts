import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseSteps } from '../../../src/walkthrough/steps'
import {
  audioKey,
  narrationProblems,
  pronounce,
  spoken,
} from '../../../src/walkthrough/video/narration'
import { loadVideo, saveVideo } from '../../../src/walkthrough/video/settings'

const file = (extra: object = {}, step: object = {}) =>
  parseSteps(
    JSON.stringify({
      audience: 'users',
      intro: 'This video shows how to sign in.',
      outro: 'You are signed in. The help guide is on the same page.',
      video: { detail: 'standard', language: 'en-US' },
      steps: [
        { id: 'form', title: 'Fill the form', help: 'Enter your email.', ...step },
        {
          id: 'home',
          title: 'Home',
          help: 'The home page shows.',
          narration: 'You see the home page.',
        },
      ],
      ...extra,
    }),
  )

describe('the narration of a steps file', () => {
  it('reads the narration fields', () => {
    const f = file()
    expect(f.video).toEqual({ detail: 'standard', language: 'en-US', helpUrl: '' })
    const published = file({ video: { helpUrl: 'https://docs.example.com/sign-in/' } })
    expect(published.video?.helpUrl).toBe('https://docs.example.com/sign-in/')
    expect(f.steps.map(s => s.narration)).toEqual(['', 'You see the home page.'])
    expect(parseSteps('{"audience":"qa","steps":[]}').video).toBeUndefined()
  })

  it('refuses a bad video section and a secret in a narration', () => {
    expect(() => file({ video: { detail: 'long' } })).toThrow(/video.detail: must be one of brief/)
    expect(() => file({ video: { language: 'english' } })).toThrow(/video.language/)
    expect(() => file({ video: { helpUrl: 'docs/sign-in' } })).toThrow(/video.helpUrl/)
    expect(() => file({}, { narration: 'Enter the key sk-live-4f9a8b7c6d5e4f3a2b1c.' })).toThrow(
      /steps\[0\].narration: looks like it has a secret/,
    )
    expect(() => file({ intro: 'Use ghp_abcdefghijklmnopqrstuvwxyz0123456789 now.' })).toThrow(
      /intro: looks like it has a secret/,
    )
  })

  it('speaks the help text of a step that has no narration', () => {
    expect(spoken(file(), true).map(s => [s.kind, s.text])).toEqual([
      ['intro', 'This video shows how to sign in.'],
      ['step', 'Enter your email.'],
      ['step', 'You see the home page.'],
      ['outro', 'You are signed in. The help guide is on the same page.'],
    ])
    expect(spoken(file(), false).map(s => s.kind)).toEqual(['step', 'step'])
  })

  it('reports an empty narration and a narration that is too long', () => {
    expect(narrationProblems(file(), true)).toEqual([])
    const long = Array.from({ length: 90 }, () => 'word').join(' ')
    const problems = narrationProblems(
      file({ intro: '', outro: undefined }, { help: '', narration: '' }),
      true,
    )
    // The problems come in the sequence of the video: the title card, the steps, the end card.
    expect(problems).toEqual([
      'intro: no text, and the title card of the video speaks it',
      'step "form": no narration and no help text, and the video needs one of them',
      'outro: no text, and the end card of the video speaks it',
    ])
    expect(narrationProblems(file({}, { narration: long }), false)).toEqual([
      'step "form": the narration is about 36 seconds, and the limit is 30; make it shorter, or divide the step',
    ])
    // A walkthrough with no video section has no narration problem.
    expect(narrationProblems(file({ video: undefined, intro: '' }), true)).toEqual([])
  })
})

describe('pronunciations', () => {
  it('changes whole words only, with any capital letters', () => {
    const words = { skillsaw: 'skill saw', SQL: 'sequel' }
    expect(pronounce('Skillsaw reads SQL. Not skillsaws, not MySQL.', words)).toBe(
      'skill saw reads sequel. Not skillsaws, not MySQL.',
    )
  })

  it('gives a different audio key for a different text, voice or engine', () => {
    const voice = { engine: 'system', voice: 'Samantha', settings: '' }
    const key = audioKey('Hello.', voice)
    expect(key).toMatch(/^[0-9a-f]{20}$/)
    expect(audioKey('Hello.', voice)).toBe(key)
    expect(audioKey('Hello!', voice)).not.toBe(key)
    expect(audioKey('Hello.', { ...voice, voice: 'Daniel' })).not.toBe(key)
    expect(audioKey('Hello.', { ...voice, engine: 'piper' })).not.toBe(key)
    expect(audioKey('Hello.', { ...voice, settings: 'model-2' })).not.toBe(key)
  })
})

describe('the video settings of the profile', () => {
  it('has a default for each key', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-vid-'))
    expect(loadVideo(cwd)).toEqual({
      engine: '',
      voice: '',
      model: '',
      aids: { pointer: true, highlight: true, zoom: true, bar: true },
      cards: true,
      pause: 600,
      cloudConsent: [],
      pronunciations: {},
    })
  })

  it('merges a patch and keeps the other keys of the profile', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-vid-'))
    saveVideo(cwd, { engine: 'system', voice: 'Samantha' })
    saveVideo(cwd, { aids: { zoom: false }, pronunciations: { skillsaw: 'skill saw' } })
    saveVideo(cwd, { pronunciations: { SQL: 'sequel' } })
    expect(loadVideo(cwd)).toMatchObject({
      engine: 'system',
      voice: 'Samantha',
      aids: { pointer: true, highlight: true, zoom: false, bar: true },
      pronunciations: { skillsaw: 'skill saw', SQL: 'sequel' },
    })
    const raw = JSON.parse(readFileSync(join(cwd, '.skillsaw/config.json'), 'utf8'))
    expect(raw.walkthrough.video.engine).toBe('system')
    expect(raw.walkthrough.pronunciations).toEqual({ skillsaw: 'skill saw', SQL: 'sequel' })
  })

  it('refuses a bad value', () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-vid-'))
    expect(() => saveVideo(cwd, { engine: 'festival' as never })).toThrow(
      /walkthrough.video.engine must be one of system, piper, elevenlabs, openai/,
    )
    expect(() => saveVideo(cwd, { pause: 60_000 })).toThrow(/pause must be 0 to 5000/)
    saveVideo(cwd, { pause: 0 })
    writeFileSync(
      join(cwd, '.skillsaw/config.json'),
      JSON.stringify({ walkthrough: { video: { aids: { zoom: 'no' } } } }),
    )
    expect(() => loadVideo(cwd)).toThrow(/aids.zoom must be true or false/)
  })
})
