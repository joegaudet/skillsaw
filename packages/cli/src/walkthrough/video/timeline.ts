// The timing arithmetic of a video. All functions here are pure.
//
// The model: the capture records the wall-clock time of frame 0 of the recording (when the page
// opens), of the start of each step, of the start of its narration, and of the end of the last step.
// The final video is the title card, then the recording from the start of step 1, then the end
// card. Thus a time in the video is the length of the title card plus the time from the start of
// step 1. The audio and the captions of a step start at its narration; its chapter and its bar
// start at its step.

/** The shortest card, in seconds. */
export const CARD_MIN = 3
/** The silence on a card before its narration, in seconds. */
export const CARD_LEAD = 0.4

const ms = (seconds: number) => Math.round(seconds * 1000) / 1000

/** The wall-clock times of one recording, in milliseconds. */
export interface Take {
  /** The time of frame 0 of the recording. */
  startedAt: number
  /** The start of each step, and the start of its narration. */
  steps: { start: number; voice: number }[]
  /** The end of the part to keep: after the last `after` action and a pause. */
  end: number
}

/** The lengths of the audio, in seconds, and the choices of the profile. */
export interface PlanInput {
  intro: number
  steps: number[]
  outro: number
  cards: boolean
  /** The silence after each narration, in milliseconds. */
  pause: number
}

/** The parts of the final video. All values are seconds. */
export interface Plan {
  /** The length of the title card. 0: no card. */
  title: number
  /** The part of the recording to keep: from `trim` in the recording, for `seconds`. */
  main: { trim: number; seconds: number }
  endCard: number
  total: number
  /** The time of each narration in the final video. */
  at: { intro?: number; steps: number[]; outro?: number }
  /** The start of each step in the final video. */
  chapters: number[]
}

const card = (audio: number, pause: number) => ms(Math.max(CARD_MIN, CARD_LEAD + audio + pause))

/** The parts of the final video, and the time of each narration in it. */
export function plan(take: Take, i: PlanInput): Plan {
  const first = take.steps[0]!.start
  const pause = i.pause / 1000
  const title = i.cards ? card(i.intro, pause) : 0
  const main = { trim: ms((first - take.startedAt) / 1000), seconds: ms((take.end - first) / 1000) }
  const endCard = i.cards ? card(i.outro, pause) : 0
  const offset = (wall: number) => ms(title + (wall - first) / 1000)
  const at: Plan['at'] = { steps: take.steps.map(s => offset(s.voice)) }
  if (i.cards) {
    at.intro = CARD_LEAD
    at.outro = ms(title + main.seconds + CARD_LEAD)
  }
  const chapters = take.steps.map(s => offset(s.start))
  return { title, main, endCard, total: ms(title + main.seconds + endCard), at, chapters }
}

/**
 * How long the capture holds the screen after the screenshot of a step, in milliseconds: until the
 * narration that started with the step ends, then for the pause.
 */
export function holdMs(h: { start: number; now: number; seconds: number; pause: number }): number {
  return Math.max(0, Math.round(h.start + h.seconds * 1000 - h.now)) + h.pause
}

export interface Cue {
  start: number
  end: number
  text: string
}

/** The sentences of a text. */
export const sentences = (text: string): string[] =>
  text
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean)

/**
 * The caption cues: one for each sentence. A sentence gets a part of the time of its narration in
 * proportion to its length, because an engine gives no time for each word.
 */
export function cues(items: { at: number; seconds: number; text: string }[]): Cue[] {
  return items.flatMap(item => {
    const parts = sentences(item.text)
    const all = parts.reduce((n, p) => n + p.length, 0)
    let start = item.at
    return parts.map((text, i) => {
      const end =
        i === parts.length - 1 ? item.at + item.seconds : start + (text.length / all) * item.seconds
      const cue = { start: ms(start), end: ms(end), text }
      start = end
      return cue
    })
  })
}

/** A time as WebVTT writes it: `hh:mm:ss.mmm`. */
export function stamp(seconds: number): string {
  const total = Math.round(seconds * 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  const s = Math.floor(total / 1000)
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}.${String(total % 1000).padStart(3, '0')}`
}

const escapeCue = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** The text of a WebVTT file. */
export function vtt(list: Cue[]): string {
  return (
    'WEBVTT\n\n' +
    list
      .map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${escapeCue(c.text)}\n`)
      .join('\n')
  )
}
