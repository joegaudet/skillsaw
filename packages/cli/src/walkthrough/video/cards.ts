// The images of the video: the title card, the end card, the bar of each step, the pointer and the
// ring of a click. Each is HTML in the livery of the repo, made into a PNG by the browser, so the
// fonts and the colours are the fonts and the colours of the pages.
import { readFileSync } from 'node:fs'
import type { Livery } from '../../core/config'
import { escapeHtml } from '../../core/html'
import { liveryCss } from '../../core/livery'
import { assetDir } from '../../core/paths'
import type { Playwright } from '../playwright'
import { FRAME } from './filter'

/** The height of the bar below the page, in pixels of the frame. */
export const BAR_H = 72
/** The size of the image of the ring. */
export const RING_SIZE = 64

/** The head of each image: the livery and the base styles, in the light theme. */
export function imageHead(l: Livery): string {
  const fonts = l.fontsUrl ? `<link rel="stylesheet" href="${escapeHtml(l.fontsUrl)}">` : ''
  const base = readFileSync(assetDir('runtime', 'base.css'), 'utf8')
  return `<!doctype html><html data-theme="light"><head><meta charset="utf-8">${fonts}<style>${liveryCss(l)}\n${base}\nhtml,body{margin:0;background:transparent}\n.card-brand .brand-mark svg,.card-brand .brand-mark img{height:72px}.card-brand .brand-name{font-size:40px}</style></head>`
}

export interface CardText {
  overline: string
  title: string
  text: string
  /** A smaller line at the bottom, for example where the help guide is. */
  foot: string
}

/** A full frame: the brand, the overline, the title and the text, on the paper of the livery. */
export function cardHtml(head: string, brand: string, c: CardText): string {
  return `${head}<body><div style="box-sizing:border-box;width:${FRAME.w}px;height:${FRAME.h}px;padding:120px 160px;background:var(--paper);display:flex;flex-direction:column;justify-content:center;gap:28px;border-top:16px solid var(--accent)">
<div class="card-brand" style="display:flex;align-items:center;gap:20px">${brand}</div>
<div class="overline" style="font-size:24px;color:var(--accent-ink)">${escapeHtml(c.overline)}</div>
<h1 style="margin:0;font:700 76px/1.1 var(--font-sans);color:var(--ink);max-width:1500px">${escapeHtml(c.title)}</h1>
<p style="margin:0;font:400 36px/1.45 var(--font-sans);color:var(--text);max-width:1400px">${escapeHtml(c.text)}</p>
<p style="margin:24px 0 0;font:400 24px/1.4 var(--font-mono);color:var(--muted)">${escapeHtml(c.foot)}</p>
</div></body></html>`
}

/**
 * The foot of the end card. A viewer of a published video cannot open a repo path, so it is the
 * published URL of the help guide, or words that tell where the guide is.
 */
export const endFoot = (helpUrl: string) =>
  helpUrl ? `Help guide: ${helpUrl}` : 'Each step is also in the help guide in this walkthrough.'

/** One image with the bar of each step, one below the other. ffmpeg shows the row of the current step. */
export function barsHtml(head: string, name: string, titles: string[]): string {
  const row = (title: string, i: number) =>
    `<div style="box-sizing:border-box;height:${BAR_H}px;display:flex;align-items:center;gap:24px;padding:0 40px;background:var(--surface);border-top:1px solid var(--line-strong);font:500 26px/1 var(--font-sans);color:var(--text)">
<span style="display:inline-flex;align-items:center;justify-content:center;min-width:44px;height:44px;border-radius:22px;background:var(--accent);color:#fff;font-weight:700">${i + 1}</span>
<span style="font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(title)}</span>
<span style="margin-left:auto;color:var(--muted);white-space:nowrap">Step ${i + 1} of ${titles.length}${name ? ` · ${escapeHtml(name)}` : ''}</span></div>`
  return `${head}<body style="width:${FRAME.w}px">${titles.map(row).join('')}</body></html>`
}

/** The pointer: an arrow with its tip at the top left corner of the image. */
export function pointerHtml(head: string): string {
  return `${head}<body><svg width="32" height="40" viewBox="0 0 32 40" style="display:block"><path d="M2 2 L2 32 L10 25 L15 37 L21 34 L16 23 L27 23 Z" fill="#111" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/></svg></body></html>`
}

/** The ring of a click, in the accent colour, with its centre at the centre of the image. */
export function ringHtml(head: string): string {
  return `${head}<body><div style="box-sizing:border-box;width:${RING_SIZE}px;height:${RING_SIZE}px;border-radius:50%;border:6px solid var(--accent);background:color-mix(in oklab,var(--accent) 22%,transparent)"></div></body></html>`
}

/** One image to make: its HTML, its size and the file. */
export interface Job {
  html: string
  w: number
  h: number
  path: string
}

interface ImagePage {
  setContent(html: string, o: { waitUntil: 'load' }): Promise<void>
  evaluate(script: string): Promise<unknown>
  setViewportSize(size: { width: number; height: number }): Promise<void>
  screenshot(o: { path: string; omitBackground: boolean }): Promise<unknown>
}

/** Makes each image in one browser. A transparent background stays transparent. */
export async function renderImages(pw: Playwright, jobs: Job[]): Promise<void> {
  const browser = await pw.chromium.launch({ headless: true })
  try {
    const context = await browser.newContext({ viewport: { width: FRAME.w, height: FRAME.h } })
    const page = (await context.newPage()) as unknown as ImagePage
    for (const job of jobs) {
      await page.setViewportSize({ width: job.w, height: job.h })
      await page.setContent(job.html, { waitUntil: 'load' })
      await page.evaluate('document.fonts.ready')
      await page.screenshot({ path: job.path, omitBackground: true })
    }
  } finally {
    await browser.close()
  }
}
