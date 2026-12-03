import { describe, expect, it } from 'vitest'
import { recorder, type RecDriver } from '../../../src/walkthrough/video/recorder'

/** A clock that only the waits move, and a driver that records its calls. */
function setup(aids = { pointer: true, highlight: true, zoom: true, bar: true }) {
  let now = 1000
  const calls: string[] = []
  const base: RecDriver = {
    startedAt: 900,
    act: async a => void calls.push(`act ${a.kind}`),
    box: async () => ({ x: 100, y: 200, width: 40, height: 20 }),
    shot: async (_p, mark, keep) => {
      calls.push(`shot ${mark ? 'mark' : ''} keep=${keep}`)
      return mark && { x: 10, y: 20, width: 100, height: 40 }
    },
    clearMark: async () => void calls.push('clear'),
    close: async () => 'rec.webm',
  }
  const r = recorder(base, {
    aids,
    view: { w: 1280, h: 800 },
    clips: [3, 1],
    pause: 500,
    clock: () => now,
    sleep: async ms => void (now += ms),
  })
  return { r, calls, base, tick: (ms: number) => (now += ms) }
}

const mark = { target: { text: 'Save' }, n: 1, color: '#e11d48' }

describe('recorder', () => {
  it('moves the pointer to a control before the action, and rings a click', async () => {
    const { r, calls } = setup()
    r.pace.start(0)
    await r.driver.act({ kind: 'click', target: { text: 'Save' }, raw: '' })
    await r.driver.act({ kind: 'goto', url: 'http://x/', raw: '' })
    const rec = await r.finish()
    expect(calls).toEqual(['act click', 'act goto'])
    expect(rec.moves).toEqual([{ at: 1000, x: 120, y: 210 }])
    // The pointer arrives first; the click is after the move.
    expect(rec.clicks).toEqual([{ at: 1900, x: 120, y: 210 }])
  })

  it('moves the pointer after the action to a control that is out of view, with no ring', async () => {
    const { r, calls, base } = setup()
    let inView = false
    base.box = async () => (inView ? { x: 100, y: 200, width: 40, height: 20 } : undefined)
    base.act = async a => {
      calls.push(`act ${a.kind}`)
      inView = true // The action scrolls the control into view.
    }
    r.pace.start(0)
    await r.driver.act({ kind: 'click', target: { text: 'Below' }, raw: '' })
    const rec = await r.finish()
    expect(calls).toEqual(['act click'])
    expect(rec.moves).toEqual([{ at: 1000, x: 120, y: 210 }])
    expect(rec.clicks).toEqual([])
  })

  it('starts the narration after the actions, moves the pointer to the highlight, zooms to it, and clears it at the next action', async () => {
    const { r, calls, tick } = setup()
    r.pace.start(0)
    tick(800) // the actions and their waits
    await r.driver.shot('a.png', mark)
    await r.pace.hold(0) // 3 s of narration from 1800, then the pause
    await r.driver.act({ kind: 'click', target: { text: 'Save' }, raw: '' })
    await r.pace.start(1)
    await r.driver.shot('b.png')
    await r.pace.hold(1)
    const rec = await r.finish()
    expect(calls).toEqual(['shot mark keep=true', 'clear', 'act click', 'shot  keep=true'])
    // The pointer goes to the highlight when it shows, before the voice names it.
    expect(rec.moves[0]).toEqual({ at: 1800, x: 60, y: 40 })
    expect(rec.zooms).toEqual([{ from: 1800, to: 5300, x: 0, y: 0, z: 1.3 }])
    expect(rec.clicks).toEqual([{ at: 6200, x: 120, y: 210 }])
    expect(rec.take).toEqual({
      startedAt: 900,
      steps: [
        { start: 1000, voice: 1800 },
        // The ring of the click ends before the next step and its bar start.
        { start: 6450, voice: 6450 },
      ],
      end: 8450, // step 2: 1 s of narration and the pause; then the pause at the end
    })
    expect(rec.file).toBe('rec.webm')
  })

  it('does not keep the highlight, zoom or move the pointer when those aids are off', async () => {
    const { r, calls } = setup({ pointer: false, highlight: false, zoom: false, bar: true })
    r.pace.start(0)
    await r.driver.shot('a.png', mark)
    await r.driver.act({ kind: 'click', target: { text: 'Save' }, raw: '' })
    const rec = await r.finish()
    expect(calls).toEqual(['shot mark keep=false', 'act click'])
    expect([rec.moves, rec.clicks, rec.zooms]).toEqual([[], [], []])
  })
})
