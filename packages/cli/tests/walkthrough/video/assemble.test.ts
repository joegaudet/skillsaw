import { describe, expect, it } from 'vitest'
import { timelineOf, toMux, type Assembly } from '../../../src/walkthrough/video/assemble'
import { endFoot } from '../../../src/walkthrough/video/cards'
import { plan } from '../../../src/walkthrough/video/timeline'

const items = [
  { kind: 'intro' as const, index: -1, title: 'Start', text: 'This video shows the sign-in.' },
  {
    kind: 'step' as const,
    index: 0,
    title: 'Fill the form',
    text: 'Enter your email. Then your password.',
  },
  { kind: 'step' as const, index: 1, title: 'Home', text: 'The home page shows.' },
  { kind: 'outro' as const, index: -1, title: 'Summary', text: 'You are signed in.' },
]
const clips = [2, 4, 2, 2].map((seconds, i) => ({ file: `c${i}.wav`, seconds, made: true }))

// The page opens at 10 000 ms; step 1 starts at 10 500, step 2 at 15 500; the end is at 19 000.
const rec = {
  take: {
    startedAt: 10_000,
    steps: [
      { start: 10_500, voice: 10_500 },
      { start: 15_500, voice: 15_500 },
    ],
    end: 19_000,
  },
  moves: [{ at: 11_000, x: 300, y: 200 }],
  clicks: [{ at: 11_700, x: 300, y: 200 }],
  zooms: [{ from: 12_000, to: 15_000, x: 300, y: 200, z: 1.2 }],
  file: 'rec.webm',
}

const assembly = (over: Partial<Assembly> = {}): Assembly => {
  const p = plan(rec.take, { intro: 2, steps: [4, 2], outro: 2, cards: true, pause: 600 })
  return {
    rec,
    plan: p,
    items,
    clips,
    view: { w: 1280, h: 800 },
    aids: { pointer: true, highlight: true, zoom: true, bar: true },
    images: { title: 't.png', end: 'e.png', bars: 'b.png', pointer: 'p.png', ring: 'r.png' },
    colours: { paper: '#f4f3f0', line: '#dcdad5' },
    out: 'out.mp4',
    ...over,
  }
}

describe('toMux', () => {
  it('gives each time in seconds from the start of step 1, and each audio at its offset', () => {
    const m = toMux(assembly())
    expect(m.trim).toBe(0.5)
    expect(m.seconds).toBe(8.5)
    expect(m.pointer!.moves).toEqual([{ at: 0.5, x: 300, y: 200, seconds: 0.6 }])
    expect(m.pointer!.start).toEqual({ x: 640, y: 400 })
    // The ring starts when the pointer arrives: 0.3 s before the click, so it shows on the control
    // and not on the page that the click opens.
    expect(m.ring!.clicks).toEqual([{ at: 0.9, x: 300, y: 200 }])
    expect(m.zooms).toEqual([{ from: 1.5, to: 4.5, x: 300, y: 200, z: 1.2 }])
    expect(m.bars).toEqual({ png: 'b.png', h: 72, steps: [0, 5] })
    expect(m.title).toEqual({ png: 't.png', seconds: 3 })
    expect(m.end).toEqual({ png: 'e.png', seconds: 3 })
    expect(m.audio).toEqual([
      { file: 'c0.wav', at: 0.4 },
      { file: 'c1.wav', at: 3 },
      { file: 'c2.wav', at: 8 },
      { file: 'c3.wav', at: 11.9 },
    ])
    expect(m.total).toBe(14.5)
  })

  it('leaves out the aids that are off', () => {
    const m = toMux(
      assembly({ aids: { pointer: false, highlight: true, zoom: false, bar: false } }),
    )
    expect([m.pointer, m.ring, m.bars, m.zooms]).toEqual([undefined, undefined, undefined, []])
  })
})

describe('timelineOf', () => {
  it('gives a chapter for each step and a caption cue for each sentence, from the same times', () => {
    const steps = [
      { id: 'form', title: 'Fill the form' },
      { id: 'home', title: 'Home' },
    ]
    const t = timelineOf(assembly(), { steps, engine: 'piper', voice: 'en_US-lessac-medium' })
    expect(t.chapters).toEqual([
      { id: 'form', title: 'Fill the form', at: 3 },
      { id: 'home', title: 'Home', at: 8 },
    ])
    expect(t.cues[0]).toEqual({ start: 0.4, end: 2.4, text: 'This video shows the sign-in.' })
    expect(t.cues.slice(1, 3).map(c => [c.start, c.text])).toEqual([
      [3, 'Enter your email.'],
      [4.889, 'Then your password.'],
    ])
    expect(t.cues.at(-1)).toEqual({ start: 11.9, end: 13.9, text: 'You are signed in.' })
    expect(t).toMatchObject({
      engine: 'piper',
      voice: 'en_US-lessac-medium',
      seconds: 14.5,
      file: 'walkthrough.mp4',
    })
  })
})

describe('the end card', () => {
  it('names no repo path: the published URL of the help guide, or the guide in words', () => {
    expect(endFoot('https://docs.example.com/sign-in/')).toBe(
      'Help guide: https://docs.example.com/sign-in/',
    )
    expect(endFoot('')).toBe('Each step is also in the help guide in this walkthrough.')
  })
})
