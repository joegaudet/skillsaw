import { describe, expect, it } from 'vitest'
import { ffmpegArgs, layout, zoomFor, type Mux } from '../../../src/walkthrough/video/filter'
import { cues, holdMs, plan, stamp, vtt } from '../../../src/walkthrough/video/timeline'
import { pcmToWav, wavInfo } from '../../../src/walkthrough/video/wav'

describe('wav', () => {
  it('wraps PCM and reads the duration back', () => {
    const wav = pcmToWav(Buffer.alloc(22050 * 2 * 3), 22050)
    expect(wavInfo(wav)).toEqual({ rate: 22050, seconds: 3 })
  })

  it('reads a file that has a chunk before `fmt`, as `say` writes', () => {
    const wav = pcmToWav(Buffer.alloc(16000 * 2), 16000)
    const junk = Buffer.concat([Buffer.from('JUNK'), Buffer.from([4, 0, 0, 0, 1, 2, 3, 4])])
    const file = Buffer.concat([wav.subarray(0, 12), junk, wav.subarray(12)])
    expect(wavInfo(file).seconds).toBe(1)
  })

  it('uses the rest of the file when the data size is not known', () => {
    const wav = pcmToWav(Buffer.alloc(8000 * 2), 8000)
    wav.writeUInt32LE(0xffffffff, 40)
    expect(wavInfo(wav).seconds).toBe(1)
  })

  it('refuses a file that is not WAV', () => {
    expect(() => wavInfo(Buffer.from('ID3 not a wav file at all'))).toThrow(/not a WAV file/)
  })
})

// A recording that starts at wall clock 10 000 ms. Step 1 starts 500 ms later. The narration of
// step 2 starts 200 ms after its step.
const take = {
  startedAt: 10_000,
  steps: [
    { start: 10_500, voice: 10_500 },
    { start: 14_500, voice: 14_700 },
  ],
  end: 21_000,
}

describe('plan', () => {
  it('places each narration at the offset of its step, after the title card', () => {
    const p = plan(take, { intro: 2, steps: [3, 5], outro: 4, cards: true, pause: 600 })
    expect(p.title).toBe(3) // 0.4 + 2 + 0.6: the 3 s minimum applies
    expect(p.main).toEqual({ trim: 0.5, seconds: 10.5 })
    expect(p.at).toEqual({ intro: 0.4, steps: [3, 7.2], outro: 13.9 })
    // A chapter starts with its step, not with its narration.
    expect(p.chapters).toEqual([3, 7])
    expect(p.endCard).toBe(5) // 0.4 + 4 + 0.6
    expect(p.total).toBe(18.5)
  })

  it('makes a card longer than 3 s for a long narration', () => {
    expect(plan(take, { intro: 6, steps: [3, 5], outro: 0, cards: true, pause: 500 }).title).toBe(
      6.9,
    )
  })

  it('has no cards when they are off', () => {
    const p = plan(take, { intro: 2, steps: [3, 5], outro: 4, cards: false, pause: 600 })
    expect(p).toMatchObject({ title: 0, endCard: 0, total: 10.5 })
    expect(p.at).toEqual({ steps: [0, 4.2] })
    expect(p.chapters).toEqual([0, 4])
  })

  it('holds a step until its narration ends, then for the pause', () => {
    expect(holdMs({ start: 1000, now: 1800, seconds: 3, pause: 600 })).toBe(2800)
    // The actions took more time than the narration: only the pause remains.
    expect(holdMs({ start: 1000, now: 9000, seconds: 3, pause: 600 })).toBe(600)
  })
})

describe('captions', () => {
  it('gives one cue for each sentence, in proportion to its length', () => {
    const list = cues([{ at: 3, seconds: 4, text: 'Enter a name. Then select Save now.' }])
    expect(list).toEqual([
      { start: 3, end: 4.529, text: 'Enter a name.' },
      { start: 4.529, end: 7, text: 'Then select Save now.' },
    ])
  })

  it('writes WebVTT with escaped text', () => {
    expect(stamp(3723.5)).toBe('01:02:03.500')
    expect(vtt([{ start: 0.4, end: 2, text: 'Select A & B --> <C>.' }])).toBe(
      'WEBVTT\n\n1\n00:00:00.400 --> 00:00:02.000\nSelect A &amp; B --&gt; &lt;C&gt;.\n',
    )
  })
})

const mux: Mux = {
  rec: 'rec.webm',
  out: 'out.mp4',
  view: { w: 1280, h: 800 },
  paper: '#f4f3f0',
  line: '#dcdad5',
  trim: 0.5,
  seconds: 10.5,
  zooms: [],
  audio: [{ file: 'a.wav', at: 0.4 }],
  total: 10.5,
}
const graph = (m: Mux) => ffmpegArgs(m)[ffmpegArgs(m).indexOf('-filter_complex') + 1]!

describe('the ffmpeg arguments', () => {
  it('puts a 1280x800 page into the 1080p frame with no scale', () => {
    expect(layout({ w: 1280, h: 800 }, 72)).toEqual({ scale: 1, w: 1280, h: 800, x: 320, y: 104 })
    expect(layout({ w: 1280, h: 800 }, 0)).toMatchObject({ scale: 1, y: 140 })
    // A larger viewport gets smaller. It never gets larger, which makes the text soft.
    expect(layout({ w: 2560, h: 1440 }, 72).scale).toBeLessThan(1)
  })

  it('writes H.264 and AAC at 1920x1080 and 30 fps', () => {
    const args = ffmpegArgs(mux)
    expect(args.join(' ')).toContain('-c:v libx264')
    expect(args.join(' ')).toContain('-c:a aac')
    expect(args.join(' ')).toContain('-r 30')
    expect(args.at(-1)).toBe('out.mp4')
    expect(graph(mux)).toContain('color=c=0xf4f3f0:s=1920x1080')
    expect(graph(mux)).toContain('trim=start=0.5:end=11')
    expect(graph(mux)).toContain('adelay=400:all=1')
  })

  it('adds a part only for an aid that is on', () => {
    expect(graph(mux)).not.toMatch(/scale=w=|crop=1920|concat/)
    const full = graph({
      ...mux,
      pointer: {
        png: 'p.png',
        start: { x: 640, y: 400 },
        moves: [{ at: 1, x: 100, y: 50, seconds: 0.5 }],
      },
      ring: { png: 'r.png', size: 48, clicks: [{ at: 1.5, x: 100, y: 50 }] },
      zooms: [
        { from: 2, to: 6, x: 100, y: 50, z: 1.2 },
        { from: 7, to: 7.5, x: 1, y: 1, z: 1.3 }, // too short for a zoom
      ],
      bars: { png: 'b.png', h: 72, steps: [0, 4] },
      title: { png: 't.png', seconds: 3 },
      end: { png: 'e.png', seconds: 5 },
    })
    expect(full).toContain("x='640+-540*") // the pointer moves from the centre to the control
    expect(full).toContain('between(t,1.5,1.95)*76') // the ring has its centre on the click
    expect(full).toContain('between(t,2,6)*100')
    expect(full).toContain('(1+0.2*(') // each zoom has its own amount
    expect(full).not.toContain('between(t,7,7.5)')
    expect(full).toContain("crop=1920:72:0:'72*(gte(t,4))'")
    expect(full).toContain('concat=n=3:v=1:a=0')
  })
})

describe('zoomFor', () => {
  const view = { w: 1280, h: 800 }
  /** The part of the page that the full zoom shows. */
  const seen = (r: { x: number; y: number; z: number }) => ({
    left: (r.x * (r.z - 1)) / r.z,
    top: (r.y * (r.z - 1)) / r.z,
    right: (r.x * (r.z - 1)) / r.z + view.w / r.z,
    bottom: (r.y * (r.z - 1)) / r.z + view.h / r.z,
  })

  it('fits the column of the control, so the edge falls in the margin before the navigation', () => {
    const control = { x: 600, y: 400, width: 100, height: 30 }
    const row = { x: 560, y: 380, width: 300, height: 80 }
    const main = { x: 240, y: 0, width: 1040, height: 800 }
    const body = { x: 0, y: 0, width: 1280, height: 800 }
    const r = zoomFor(view, control, [row, main, body])!
    expect(r.z).toBeCloseTo(1280 / 1064, 3)
    expect(seen(r).left).toBeCloseTo(216, 0) // 24 px left of the column
    expect(seen(r).right).toBeCloseTo(1280, 0)
  })

  it('zooms a little more when a column is near one side, so the other edge falls before the navigation', () => {
    // The switchyard guide at 1280x800: the navigation text ends at about x 292, the column is 410..1222.
    const control = { x: 650, y: 380, width: 120, height: 40 }
    const demo = { x: 430, y: 200, width: 772, height: 500 }
    const main = { x: 410, y: 0, width: 812, height: 800 }
    const layout = { x: 20, y: 0, width: 1240, height: 800 }
    const r = zoomFor(view, control, [
      demo,
      main,
      layout,
      { x: 0, y: 0, width: 1280, height: 800 },
    ])!
    expect(r.z).toBeGreaterThan(1.3)
    expect(r.z).toBeLessThanOrEqual(1.5)
    expect(seen(r).left).toBeCloseTo(410 - 24, 0)
    expect(seen(r).right).toBeCloseTo(1280, 0)
  })

  it('zooms to a narrow form at the full zoom when its parent is the full page', () => {
    const control = { x: 600, y: 420, width: 80, height: 32 }
    const form = { x: 440, y: 250, width: 400, height: 300 }
    const r = zoomFor(view, control, [form, { x: 0, y: 0, width: 1280, height: 800 }])!
    expect(r.z).toBe(1.3)
    const s = seen(r)
    expect(s.left).toBeLessThan(440 - 24)
    expect(s.right).toBeGreaterThan(840 + 24)
    expect(s.top).toBeLessThan(250 - 24)
    expect(s.bottom).toBeGreaterThan(550 + 24)
  })

  it('keeps a margin round a control with no container, and stays in the page', () => {
    const r = zoomFor(view, { x: 1200, y: 760, width: 60, height: 30 }, [])!
    expect(r.z).toBe(1.3)
    const s = seen(r)
    expect(s.right).toBeCloseTo(1280, 0)
    expect(s.bottom).toBeCloseTo(800, 0)
  })

  it('gives no zoom when the only container is the full page', () => {
    const wide = { x: 0, y: 300, width: 1280, height: 60 }
    expect(zoomFor(view, wide, [{ x: 0, y: 0, width: 1280, height: 800 }])).toBeUndefined()
  })
})
