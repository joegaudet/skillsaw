// `walkthrough capture --video`: the audio first, then the recorded capture, then the video.
import { copyFileSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UsageError } from '../../core/command'
import { loadConfig, type Livery } from '../../core/config'
import { logoMarkup } from '../../core/livery'
import { capture, firstUrl, type CaptureOptions } from '../capture'
import { playwrightDriver, type DriverOptions, type Playwright } from '../playwright'
import type { StepsFile } from '../steps'
import {
  CAPTIONS_FILE,
  POSTER_FILE,
  timelineOf,
  toMux,
  VIDEO_FILE,
  type Assembly,
} from './assemble'
import {
  barsHtml,
  BAR_H,
  cardHtml,
  endFoot,
  imageHead,
  pointerHtml,
  renderImages,
  ringHtml,
  RING_SIZE,
  type Job,
} from './cards'
import { ffmpegArgs, FRAME } from './filter'
import { spoken, type Spoken } from './narration'
import { recorder, type Recording } from './recorder'
import { findProgram, runOrThrow, type Deps } from './run'
import { loadVideo, type VideoSettings } from './settings'
import { plan as makePlan, vtt } from './timeline'
import { chooseVoice, makeAudio, type Choice, type Clip } from './voice'

/** The install command of a program, for this operating system. */
export function installHint(program: 'ffmpeg', platform: NodeJS.Platform): string {
  const by: Partial<Record<NodeJS.Platform, string>> = {
    darwin: `brew install ${program}`,
    linux: `sudo apt-get install ${program}`,
    win32: `winget install ${program}`,
  }
  return by[platform] ?? `install ${program} from https://ffmpeg.org/download.html`
}

/** The longest time of the ffmpeg call: 30 minutes. */
const FFMPEG_TIMEOUT = 30 * 60_000

/** The folder of the video files, next to the page. */
export const videoDir = (dir: string) => join(dir, 'video')

export interface VideoRun {
  root: string
  dir: string
  file: StepsFile
  /** The name of the flow: the `h1` of the page. */
  title: string
  /** The locale of the profile: the language when `video.language` is empty. */
  locale: string
  d: Deps
  log(line: string): void
}

/** What the recording needs: the voice, the texts and their audio. */
export interface Prepared {
  settings: VideoSettings
  choice: Choice
  ffmpeg: string
  items: Spoken[]
  clips: Clip[]
}

/**
 * Everything before the browser: ffmpeg, the voice, and the audio of each text (from the cache
 * when the text did not change). It stops before the recording when something is missing.
 */
export async function prepareVideo(r: VideoRun): Promise<Prepared> {
  const ffmpeg = findProgram('ffmpeg', r.d.env, r.d.platform)
  if (!ffmpeg)
    throw new UsageError(
      `the video needs ffmpeg, and it is not on PATH. Install it: ${installHint('ffmpeg', r.d.platform)}`,
    )
  if (!r.file.video)
    throw new UsageError(
      'steps.json has no "video" section; add { "video": { "detail": "standard" } } to make a video',
    )
  const settings = loadVideo(r.root)
  const choice = await chooseVoice(settings, r.file.video.language || r.locale, r.d)
  if (choice.note) r.log(`note: ${choice.note}`)
  r.log(`voice: ${choice.engine.name} engine, voice ${choice.voice}`)
  const items = spoken(r.file, settings.cards)
  const clips = await makeAudio(items, choice, {
    cache: join(videoDir(r.dir), 'cache'),
    words: settings.pronunciations,
  })
  const made = clips.filter(c => c.made).length
  r.log(`audio: ${made} made, ${clips.length - made} from the cache`)
  return { settings, choice, ffmpeg, items, clips }
}

/** Runs the capture in a recorded browser. The screenshots are the same as with no video. */
async function record(
  r: VideoRun,
  p: Prepared,
  o: { pw: Playwright; driver: DriverOptions; capture: CaptureOptions },
): Promise<Recording> {
  const base = await playwrightDriver(o.pw, {
    ...o.driver,
    record: join(videoDir(r.dir), 'work'),
    warm: firstUrl(r.file, o.capture.baseUrl),
  })
  const clips = p.items.flatMap((item, i) => (item.kind === 'step' ? [p.clips[i]!.seconds] : []))
  const rec = recorder(base, {
    aids: p.settings.aids,
    view: { w: o.driver.width, h: o.driver.height },
    clips,
    pause: p.settings.pause,
  })
  try {
    await capture(r.file, rec.driver, { ...o.capture, pace: rec.pace })
  } catch (e) {
    await base.close().catch(() => {})
    throw e
  }
  return rec.finish()
}

/** The images of the video, in the livery. */
function imageJobs(
  r: VideoRun,
  p: Prepared,
  work: string,
): { jobs: Job[]; images: Assembly['images'] } {
  const l: Livery = loadConfig(r.root).livery
  const head = imageHead(l)
  const brand = logoMarkup(l, r.root)
  const title = r.title || 'Walkthrough'
  const at = (name: string) => join(work, name)
  const full = { w: FRAME.w, h: FRAME.h }
  const jobs: Job[] = [
    { html: pointerHtml(head), w: 32, h: 40, path: at('pointer.png') },
    { html: ringHtml(head), w: RING_SIZE, h: RING_SIZE, path: at('ring.png') },
    {
      html: barsHtml(
        head,
        l.name,
        r.file.steps.map(s => s.title),
      ),
      w: FRAME.w,
      h: BAR_H * r.file.steps.length,
      path: at('bars.png'),
    },
  ]
  if (p.settings.cards) {
    jobs.push({
      html: cardHtml(head, brand, { overline: 'Walkthrough', title, text: r.file.intro, foot: '' }),
      ...full,
      path: at('title.png'),
    })
    const foot = endFoot(r.file.video?.helpUrl ?? '')
    jobs.push({
      html: cardHtml(head, brand, { overline: 'Summary', title, text: r.file.outro, foot }),
      ...full,
      path: at('end.png'),
    })
  }
  const images = Object.fromEntries(jobs.map(j => [j.path.slice(work.length + 1, -4), j.path]))
  return { jobs, images }
}

/** The poster of the player is the title card. With no cards, the player has no poster. */
function writePoster(out: string, title: string | undefined): void {
  rmSync(join(out, POSTER_FILE), { force: true })
  if (title) copyFileSync(title, join(out, POSTER_FILE))
}

/** Records the flow, then makes `video/walkthrough.mp4`, `video/poster.png`, `video/captions.vtt` and `video/timeline.json`. */
export async function produceVideo(
  r: VideoRun,
  p: Prepared,
  o: { pw: Playwright; driver: DriverOptions; capture: CaptureOptions },
): Promise<string> {
  const out = videoDir(r.dir)
  const work = join(out, 'work')
  rmSync(work, { recursive: true, force: true })
  mkdirSync(work, { recursive: true })
  const started = Date.now()
  const rec = await record(r, p, o)
  const { jobs, images } = imageJobs(r, p, work)
  await renderImages(o.pw, jobs)
  writePoster(out, images.title)
  const seconds = (item: Spoken['kind']) =>
    p.clips[p.items.findIndex(i => i.kind === item)]?.seconds ?? 0
  const plan = makePlan(rec.take, {
    intro: seconds('intro'),
    steps: [],
    outro: seconds('outro'),
    cards: p.settings.cards,
    pause: p.settings.pause,
  })
  const a: Assembly = {
    rec,
    plan,
    items: p.items,
    clips: p.clips,
    images,
    view: { w: o.driver.width, h: o.driver.height },
    aids: p.settings.aids,
    colours: { paper: '#f4f3f0', line: '#dcdad5' },
    out: join(out, VIDEO_FILE),
  }
  // ffmpeg needs about one second of CPU for each second of video.
  await runOrThrow(r.d, p.ffmpeg, ffmpegArgs(toMux(a)), { timeout: FFMPEG_TIMEOUT })
  const timeline = timelineOf(a, {
    steps: r.file.steps,
    engine: p.choice.engine.name,
    voice: p.choice.voice,
  })
  writeFileSync(join(out, CAPTIONS_FILE), vtt(timeline.cues))
  writeFileSync(join(out, 'timeline.json'), JSON.stringify(timeline, null, 2) + '\n')
  rmSync(work, { recursive: true, force: true })
  const mb = (statSync(a.out).size / 1e6).toFixed(1)
  r.log(
    `video: ${a.out.slice(r.root.length + 1)} (${plan.total.toFixed(1)} s, ${mb} MB, made in ${Math.round((Date.now() - started) / 1000)} s; audio by the ${p.choice.engine.name} engine)`,
  )
  return a.out
}
