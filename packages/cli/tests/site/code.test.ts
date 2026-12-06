import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// The code blocks of the built site (scripts/build-site.mjs), in a real browser: the colours of
// the tokens in the two themes, and the livery command that site.js changes.
const SITE = join(dirname(fileURLToPath(import.meta.url)), '../../../../site')
const PAGES = ['index.html', ...readdirSync(join(SITE, 'guide')).map(name => `guide/${name}`)]

let browser: Browser
beforeAll(async () => {
  browser = await chromium.launch()
}, 60_000)
afterAll(() => browser?.close(), 60_000)

/** Opens a page of the site from file://. The test loads no font or other file from the web. */
async function open(path: string): Promise<Page> {
  const page = await browser.newPage()
  await page.route(/^https?:/, route => route.abort())
  await page.goto(pathToFileURL(join(SITE, path)).href)
  return page
}

/**
 * A script for the page: the lowest contrast ratio of the text of the code blocks, with the
 * token that has it. The tests have no DOM types, so the script is text.
 */
const LOWEST_CONTRAST = `(() => {
  const rgba = css => {
    const m = /^rgba?\\(([\\d.]+), ([\\d.]+), ([\\d.]+)(?:, ([\\d.]+))?\\)$/.exec(css)
    if (!m) throw new Error('not an rgb colour: ' + css)
    return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])]
  }
  const luminance = ([r, g, b]) => {
    const lin = c => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  }
  // The first background with a colour. A code block has an opaque background.
  const background = el => {
    for (let e = el; e; e = e.parentElement) {
      const c = rgba(getComputedStyle(e).backgroundColor)
      if (c[3] === 0) continue
      if (c[3] < 1) throw new Error('a code block background is not opaque: ' + e.className)
      return c
    }
    return [255, 255, 255, 1]
  }
  let low = { ratio: Infinity, token: '' }
  for (const el of document.querySelectorAll('pre, pre span')) {
    if (!el.textContent.trim()) continue
    const [a, b] = [rgba(getComputedStyle(el).color), background(el)].map(luminance)
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (ratio < low.ratio) low = { ratio, token: el.className + ': ' + el.textContent }
  }
  return low
})()`

describe('the code blocks of the site', () => {
  for (const path of PAGES)
    it(`${path}: each token meets WCAG AA in the light and the dark theme`, async () => {
      const page = await open(path)
      for (const theme of ['light', 'dark']) {
        await page.evaluate(`document.documentElement.dataset.theme = '${theme}'`)
        const low = await page.evaluate<{ ratio: number; token: string }>(LOWEST_CONTRAST)
        expect(low.ratio, `${theme}, ${low.token}`).toBeGreaterThanOrEqual(4.5)
      }
      await page.close()
    })

  it('changes the strings of the livery command, and keeps its tokens', async () => {
    const page = await open('index.html')
    await page.fill('[data-livery-name]', 'Zephyr "Labs"')
    await page.click('[data-accent="#059669"]')
    const code = page.locator('[data-livery-command]')
    expect(await code.textContent()).toBe(
      'npx @skillsaw/cli livery set --name "Zephyr Labs" --accent "#059669"',
    )
    expect(await code.locator('.tok-cmd').allTextContents()).toEqual(['npx'])
    expect(await code.locator('.tok-flag').allTextContents()).toEqual(['--name', '--accent'])
    expect(await code.locator('.tok-str').allTextContents()).toEqual(['"Zephyr Labs"', '"#059669"'])
    await page.close()
  })
})
