import { readFileSync, writeFileSync } from 'node:fs'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { newOnePager, newUi } from '../../src/one-pager/one-pager'
import { resolvePlaywright } from '../../src/walkthrough/playwright'

// The real browser, as in tests/walkthrough/playwright.test.ts: the mock-up runtime is DOM code.
const found = resolvePlaywright(process.cwd())
const reason = found ? '' : ' (SKIPPED: cannot resolve `playwright`)'

interface Page {
  goto(url: string): Promise<unknown>
  click(selector: string): Promise<void>
  isVisible(selector: string): Promise<boolean>
}
interface Browser {
  newPage(): Promise<Page>
  close(): Promise<void>
}

const BODY = `<div class="ui-banner"><strong>Mock-up</strong><p>Test.</p></div>
<button id="pick" data-set="state:picked">Pick</button>
<button id="other" data-set="tab:two">Two</button>
<button id="reset" data-reset>Start again</button>
<p id="html-start" data-when="state:start">start</p>
<p id="html-picked" data-when="state:picked">picked</p>
<p id="tab-two" data-when="tab:two">two</p>
<svg width="100" height="40"><g id="svg-start" data-when="state:start"><rect width="40" height="40"/></g>
<g id="svg-picked" data-when="state:picked"><rect x="50" width="40" height="40"/></g></svg>`

describe(`mock-up runtime (ui.js) in a browser${reason}`, () => {
  let browser: Browser | undefined
  let page: Page
  let url: string

  beforeAll(async () => {
    if (!found) return
    const root = mkdtempSync(join(tmpdir(), 'skillsaw-ui-'))
    const dir = newOnePager(root, { slug: 'x', title: 'X', owner: 'J', date: '2026-01-01' })
    const file = newUi(root, dir, 'page', 'Page')
    const text = readFileSync(file, 'utf8')
      .replace('<body>', '<body data-start="state:start tab:one">')
      .replace(/<!-- The banner[\s\S]*<\/dialog>/, BODY)
    writeFileSync(file, text)
    url = pathToFileURL(file).href
    const mod = (await import(pathToFileURL(found).href)) as {
      chromium?: { launch(): Promise<Browser> }
      default?: { chromium: { launch(): Promise<Browser> } }
    }
    browser = await (mod.chromium ?? mod.default!.chromium).launch()
    page = await browser.newPage()
  }, 60_000)
  afterAll(() => browser?.close(), 60_000)

  const visible = async (...ids: string[]) => Promise.all(ids.map(id => page.isVisible(`#${id}`)))

  it.skipIf(!found)(
    'data-when shows and hides HTML and SVG elements',
    { timeout: 60_000 },
    async () => {
      await page.goto(url)
      expect(await visible('html-start', 'html-picked', 'svg-start', 'svg-picked')).toEqual([
        true,
        false,
        true,
        false,
      ])
      await page.click('#pick')
      expect(await visible('html-start', 'html-picked', 'svg-start', 'svg-picked')).toEqual([
        false,
        true,
        false,
        true,
      ])
    },
  )

  it.skipIf(!found)(
    'data-reset puts each key back to the start state',
    { timeout: 60_000 },
    async () => {
      await page.goto(url)
      await page.click('#pick')
      await page.click('#other')
      expect(await visible('html-picked', 'tab-two')).toEqual([true, true])
      await page.click('#reset')
      expect(await visible('html-start', 'html-picked', 'tab-two')).toEqual([true, false, false])
    },
  )

  it.skipIf(!found)('opens in the state that the URL hash gives', { timeout: 60_000 }, async () => {
    await page.goto('about:blank')
    await page.goto(`${url}#state=picked&tab=two`)
    expect(await visible('html-start', 'svg-picked', 'tab-two')).toEqual([false, true, true])
    // The reset goes back to the state of the link, which is the start of this view.
    await page.click('#reset')
    expect(await visible('svg-picked', 'tab-two')).toEqual([true, true])
  })
})
