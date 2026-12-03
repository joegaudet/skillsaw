// The real pipeline: the system voice, Chromium and ffmpeg. It skips itself, with the reason, when
// one of them is not on this machine (for example CI on Linux with no espeak-ng).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { main } from '../../../src/cli'
import { resolvePlaywright } from '../../../src/walkthrough/playwright'
import { systemEngine } from '../../../src/walkthrough/video/engines'
import { findProgram, realDeps } from '../../../src/walkthrough/video/run'

const voiceProblem = await systemEngine(realDeps()).problem()
const missing = [
  !findProgram('ffmpeg', process.env, process.platform) && 'ffmpeg',
  !findProgram('ffprobe', process.env, process.platform) && 'ffprobe',
  voiceProblem && `a system voice (${voiceProblem})`,
  !resolvePlaywright(process.cwd()) && 'Playwright',
].filter(Boolean)
const reason = missing.length ? ` (SKIPPED: this machine has no ${missing.join(', ')})` : ''

// The field has a fixed place: 100,300 in the page, 300x40.
const PAGE = `<!doctype html><title>Lumen</title><body style="margin:0;font:18px sans-serif;background:#fff">
<h1 style="margin:40px 100px">Lumen sign-in</h1>
<label style="position:absolute;left:100px;top:260px">Access code</label>
<input id="code" aria-label="Access code" style="position:absolute;left:100px;top:300px;width:300px;height:40px;box-sizing:border-box;font:24px monospace;color:#000;background:#fff;border:1px solid #888">
<button style="position:absolute;left:100px;top:380px;font-size:18px" onclick="document.body.insertAdjacentHTML('beforeend','<p id=done style=position:absolute;left:100px;top:440px>Done</p>')">Save</button>
<label style="position:absolute;left:100px;top:1500px">Comment <input aria-label="Comment" style="font:18px sans-serif"></label>
<div style="height:2400px"></div>`

const DIR = 'docs/walkthroughs/2026-01-02-code'
const STEPS = {
  audience: 'users',
  intro: 'This video shows how to save a code.',
  outro: 'The code is saved.',
  video: { detail: 'brief', language: 'en-US' },
  steps: [
    {
      id: 'code',
      title: 'Enter the code',
      actions: [{ goto: '/' }, { fill: { label: 'Access code' }, value: { env: 'WT_VIDEO_CODE' } }],
      highlight: { role: 'button', name: 'Save' },
      after: [{ click: { role: 'button', name: 'Save' } }],
      help: 'Enter your access code. Then select Save.',
    },
    {
      id: 'done',
      title: 'Done',
      actions: [{ waitFor: { text: 'Done' } }],
      help: 'The page shows Done.',
    },
    // Below the fold and with no highlight: the scroll of the action decides the screenshot.
    {
      id: 'comment',
      title: 'Comment',
      actions: [{ fill: { label: 'Comment' }, value: 'Below the fold.' }],
      help: 'Enter a comment.',
    },
  ],
}

const probe = (file: string) =>
  JSON.parse(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_name,codec_type,width,height,r_frame_rate:format=duration',
        '-of',
        'json',
        file,
      ],
      { encoding: 'utf8' },
    ),
  ) as {
    streams: {
      codec_name: string
      codec_type: string
      width?: number
      height?: number
      r_frame_rate: string
    }[]
    format: { duration: string }
  }

/**
 * The darkest grey level of each frame from `from` to `to`, in the top rows of the field. The field
 * is at frame pixels 420..720, 404..444. The tip of the pointer is at its centre (y 424), and the
 * arrow is below its tip, so the rows 409..420 never show the pointer.
 */
function darkest(file: string, from: number, to: number): number[] {
  const [w, h] = [290, 12]
  const args = ['-v', 'error', '-ss', String(from), '-t', String(to - from), '-i', file]
  const raw = execFileSync(
    'ffmpeg',
    [...args, '-vf', `crop=${w}:${h}:425:409,format=gray`, '-f', 'rawvideo', '-'],
    { maxBuffer: 1e8 },
  )
  const frames: number[] = []
  for (let at = 0; at + w * h <= raw.length; at += w * h)
    frames.push(Math.min(...raw.subarray(at, at + w * h)))
  return frames
}

const hashes = (dir: string) =>
  Object.fromEntries(
    readdirSync(join(dir, 'shots'))
      .filter(f => f.endsWith('.png'))
      .map(f => [
        f,
        createHash('sha256')
          .update(readFileSync(join(dir, 'shots', f)))
          .digest('hex'),
      ]),
  )

describe(`walkthrough capture --video with the real tools${reason}`, () => {
  let server: Server
  let cwd: string
  const out: string[] = []
  const run = (...argv: string[]) =>
    main(['walkthrough', ...argv], { cwd, out: l => out.push(l), err: l => out.push(l) })

  beforeAll(async () => {
    server = createServer((_, res) => res.end(PAGE))
    await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
    cwd = mkdtempSync(join(tmpdir(), 'skillsaw-video-'))
    process.env.WT_VIDEO_CODE = 'secret-9431-code'
    await run(
      'profile',
      'set',
      '--base-url',
      `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    )
    await run(
      'new',
      'code',
      '--title',
      'Save a code',
      '--owner',
      'Joe',
      '--date',
      '2026-01-02',
      '--audience',
      'users',
    )
    writeFileSync(join(cwd, DIR, 'steps.json'), JSON.stringify(STEPS))
    await run('voice', 'set', '--engine', 'system')
    // No zoom: the box of the field then stays at one place in the frame.
    const config = JSON.parse(readFileSync(join(cwd, '.skillsaw/config.json'), 'utf8'))
    config.walkthrough.video.aids = { zoom: false }
    writeFileSync(join(cwd, '.skillsaw/config.json'), JSON.stringify(config))
  })
  afterAll(() => server?.close())

  it.skipIf(missing.length > 0)(
    'makes an H.264 and AAC video at 1080p, with captions at the step offsets, the same screenshots, and no secret in a frame',
    async () => {
      expect(await run('capture', DIR)).toBe(0)
      const before = hashes(join(cwd, DIR))
      expect(await run('capture', DIR, '--video')).toBe(0)
      expect(hashes(join(cwd, DIR))).toEqual(before)

      const mp4 = join(cwd, DIR, 'video/walkthrough.mp4')
      const info = probe(mp4)
      const video = info.streams.filter(s => s.codec_type === 'video')
      const audio = info.streams.filter(s => s.codec_type === 'audio')
      expect(video).toEqual([
        expect.objectContaining({
          codec_name: 'h264',
          width: 1920,
          height: 1080,
          r_frame_rate: '30/1',
        }),
      ])
      expect(audio).toEqual([expect.objectContaining({ codec_name: 'aac' })])

      const timeline = JSON.parse(readFileSync(join(cwd, DIR, 'video/timeline.json'), 'utf8'))
      expect(Math.abs(Number(info.format.duration) - timeline.seconds)).toBeLessThan(0.2)
      // The video is at least the audio plus a pause after each text.
      const cache = join(cwd, DIR, 'video/cache')
      const wavs = readdirSync(cache).filter(f => f.endsWith('.wav'))
      expect(wavs).toHaveLength(5)
      const speech = wavs.reduce((n, f) => n + Number(probe(join(cache, f)).format.duration), 0)
      expect(timeline.seconds).toBeGreaterThan(speech + 5 * 0.6)

      // The narration of each step starts after its actions: at or after its chapter, and before
      // the next chapter. The captions file has each cue.
      const vtt = readFileSync(join(cwd, DIR, 'video/captions.vtt'), 'utf8')
      const starts: number[] = timeline.cues.map((c: { start: number }) => c.start)
      timeline.chapters.forEach((c: { at: number }, i: number) => {
        const next = timeline.chapters[i + 1]?.at ?? timeline.seconds
        expect(starts.some(at => at >= c.at && at < next)).toBe(true)
      })
      for (const at of starts) {
        const stamp = new Date(Math.round(at * 1000)).toISOString().slice(11, 23)
        expect(vtt).toContain(`${stamp} --> `)
      }
      expect(existsSync(join(cwd, DIR, 'video/work'))).toBe(false)
      // The poster of the player is the title card, a 1920x1080 PNG.
      const poster = readFileSync(join(cwd, DIR, 'video/poster.png'))
      expect([poster.readUInt32BE(16), poster.readUInt32BE(20)]).toEqual([1920, 1080])

      // From the fill to the end of the step, the field shows no dark text: the value is hidden.
      const [step1, step2] = timeline.chapters.map((c: { at: number }) => c.at)
      const frames = darkest(mp4, step1 + 1.5, step2 + 1)
      expect(frames.length).toBeGreaterThan(100)
      expect(Math.min(...frames)).toBeGreaterThan(90)
    },
    240_000,
  )
})
