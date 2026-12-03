import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildPage, newPage } from '../../src/walkthrough/page'
import { resolvePlaywright } from '../../src/walkthrough/playwright'

// The real browser, as in tests/one-pager/ui-runtime.test.ts: the page runtime is DOM code.
const found = resolvePlaywright(process.cwd())
const reason = found ? '' : ' (SKIPPED: cannot resolve `playwright`)'

interface Page {
  goto(url: string): Promise<unknown>
  click(selector: string): Promise<void>
  evaluate(script: string): Promise<unknown>
}
interface Browser {
  newPage(): Promise<Page>
  close(): Promise<void>
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)
// Each `img` of the document that has no `src`. A browser shows such an image as a broken image.
const NO_SRC = `[...document.querySelectorAll('img')].filter(i => !i.getAttribute('src')).length`

describe(`walkthrough page runtime (walkthrough.js) in a browser${reason}`, () => {
  let browser: Browser | undefined
  let page: Page
  let url: string

  beforeAll(async () => {
    if (!found) return
    const root = mkdtempSync(join(tmpdir(), 'skillsaw-wt-'))
    const dir = newPage(root, {
      slug: 'x',
      title: 'X',
      owner: 'J',
      date: '2026-01-01',
      audience: 'qa',
    })
    const steps = [{ id: 'open', title: 'Open', actions: [{ goto: '/' }], expected: 'A page.' }]
    writeFileSync(join(dir, 'steps.json'), JSON.stringify({ audience: 'qa', steps }))
    mkdirSync(join(dir, 'shots'))
    writeFileSync(join(dir, 'shots/01-open.png'), PNG)
    url = pathToFileURL(buildPage(root, dir)).href
    const mod = (await import(pathToFileURL(found).href)) as {
      chromium?: { launch(): Promise<Browser> }
      default?: { chromium: { launch(): Promise<Browser> } }
    }
    browser = await (mod.chromium ?? mod.default!.chromium).launch()
    page = await browser.newPage()
  }, 60_000)
  afterAll(() => browser?.close(), 60_000)

  it.skipIf(!found)(
    'has no image with no source, before and after the lightbox opens',
    { timeout: 60_000 },
    async () => {
      await page.goto(url)
      expect(await page.evaluate(NO_SRC)).toBe(0)
      await page.click('.wt-shot')
      expect(await page.evaluate(`document.querySelector('dialog.wt-lightbox').open`)).toBe(true)
      expect(
        await page.evaluate(`document.querySelector('dialog.wt-lightbox img').getAttribute('src')`),
      ).toMatch(/shots\/01-open\.png$/)
      expect(await page.evaluate(NO_SRC)).toBe(0)
    },
  )
})
