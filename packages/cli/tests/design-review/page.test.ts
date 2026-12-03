import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { setStatus } from '../../src/design-review/actions'
import { buildReview } from '../../src/design-review/build'
import { installFake, type Store } from './fake-runtime'
import { makeRepo, sample, writeSample } from './helpers'

// The real browser: the page script is DOM code. The page opens from file://.
let browser: Browser
let url: string
/** The page with no `#…` part. */
const base = () => url.split('#')[0]!

beforeAll(async () => {
  const root = makeRepo()
  const dir = writeSample(root, sample({ context: 'Readers pick up held books from the shelf.' }))
  buildReview(root, dir)
  setStatus(root, dir, 'open')
  url = pathToFileURL(`${dir}/index.html`).href
  browser = await chromium.launch()
}, 60_000)
afterAll(() => browser?.close(), 60_000)

const text = (page: Page) => page.evaluate('document.body.innerText') as Promise<string>

/** Starts as a typed reviewer, or as the signed-in reviewer of a fake runtime. */
async function start(page: Page, role: string, name?: string) {
  await page.waitForSelector('#who-role')
  if (name) await page.fill('#who-name', name)
  await page.selectOption('#who-role', role)
  await page.click('#start')
  await page.waitForSelector('.dr-step')
}

/** Answers the compare step with a number key, then the text step, then opens the summary. */
async function answer(page: Page, key: string, note: string, words: string) {
  await page.keyboard.press('p')
  expect(await page.getAttribute('.dr-seg button:nth-child(2)', 'aria-pressed')).toBe('true')
  await page.keyboard.press(key)
  if (note) {
    await page.fill('#note', note)
    await page.press('#note', 'Tab')
  }
  await page.keyboard.press('ArrowRight')
  await page.fill('#note', words)
  await page.press('#note', 'Tab')
  await page.keyboard.press('ArrowRight')
  await page.waitForSelector('.dr-mine')
}

describe('the design review page with no runtime (file://)', () => {
  it('answers, downloads a response file, keeps the answers after a reload, and fits a phone', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.goto(url)
    expect(await text(page)).toContain('Who sees the answers')
    expect(await text(page)).toContain('Readers pick up held books from the shelf.')
    expect(await text(page)).toContain('A note is necessary for "Needs change".')
    expect(await text(page)).not.toContain('Reject')
    expect(await text(page)).toContain(
      'Response files are in the repo: anyone with access to the repo can read them.',
    )
    await start(page, 'engineer', 'Ana')
    expect(await page.locator('.dr-frame iframe').count()).toBe(1)
    await answer(page, '3', 'Make the rows taller.', 'Nothing else.')
    expect(await text(page)).toContain('2 of 2 steps answered')
    expect(await text(page)).toContain('Send the file to the owner')

    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#download')])
    const saved = JSON.parse(readFileSync((await dl.path())!, 'utf8'))
    expect(saved).toMatchObject({
      reviewer: 'Ana',
      role: 'engineer',
      round: 1,
      signedIn: false,
      review: '2026-12-02-shelf',
    })
    expect(saved.answers.shelf).toMatchObject({ value: 'change', note: 'Make the rows taller.' })
    expect(saved.answers.words.value).toBe('Nothing else.')
    expect(dl.suggestedFilename()).toBe('2026-12-02-shelf-ana-r1.json')

    await page.reload()
    await page.waitForSelector('.dr-mine')
    expect(await text(page)).toContain('2 of 2 steps answered')

    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(base() + '#shelf')
    await page.waitForSelector('.dr-step')
    expect(await page.isVisible('#rail')).toBe(false)
    await page.click('.dr-menu')
    expect(await page.isVisible('#rail')).toBe(true)
    const wide = (await page.evaluate('document.documentElement.scrollWidth')) as number
    expect(wide).toBeLessThanOrEqual(390)
    await page.close()
  }, 60_000)

  it('asks for a note for Needs change, and keeps a second typed reviewer apart', async () => {
    const page = await browser.newPage()
    await page.goto(base() + '#intro')
    await page.evaluate("localStorage.removeItem('skillsaw-review:2026-12-02-shelf:me')")
    await page.reload()
    await start(page, 'design', 'Bo')
    await page.keyboard.press('3')
    expect(await text(page)).toContain('Note (necessary)')
    expect(await page.inputValue('#note')).toBe('')
    await page.close()
  }, 60_000)
})

describe('the design review page with a fake claude.ai runtime', () => {
  it('keeps answers private while open, shows the owner progress only, and shows all the summary after close', async () => {
    const store: Store = new Map()
    const names: Record<string, string> = {
      u_owner: 'Sam Owner',
      u_ana: 'Ana Lee',
      u_bo: 'Bo Park',
    }
    const open = async (id: string, isOwner = false) => {
      const ctx = await browser.newContext()
      await installFake(ctx, store, { id, name: names[id]!, isOwner }, names)
      const page = await ctx.newPage()
      page.on('dialog', d => d.accept())
      await page.goto(base())
      return page
    }
    const ana = await open('u_ana')
    await page$(ana, 'signed in as')
    expect(await text(ana)).toContain(
      'Other reviewers do not see your answers until the review closes. The owner and the editors of this page can read them.',
    )
    await start(ana, 'design')
    await answer(ana, '1', '', 'Ana words here.')
    const bo = await open('u_bo')
    await start(bo, 'engineer')
    await answer(bo, '3', 'Too dense for staff.', 'Bo words here.')
    await waitFor(() => store.has('responses/u_ana') && store.has('responses/u_bo'))

    expect(await text(ana)).not.toContain('Too dense')
    expect(await text(ana)).toContain('Do not send the file to the owner')
    expect(await text(bo)).not.toContain('Ana words')

    const owner = await open('u_owner', true)
    await owner.waitForSelector('.dr-progress')
    await waitFor(async () => (await text(owner)).includes('Bo Park'))
    const view = await text(owner)
    expect(view).toContain('Ana Lee')
    expect(view).toMatch(/2 of 2/)
    expect(view).not.toContain('Too dense')
    expect(view).not.toContain('words here')

    await owner.click('#close')
    await waitFor(
      () => (store.get('meta/state') as { status?: string } | undefined)?.status === 'closed',
    )
    for (const page of [ana, bo, owner]) {
      await page.goto(base() + '#results')
      await page.waitForSelector('.dr-results')
      await waitFor(async () => (await text(page)).includes('Too dense for staff.'))
      const t = await text(page)
      expect(t).toContain('Reviewers disagree')
      expect(t).toContain('Bo Park')
      expect(t).toContain('Engineer')
      expect(t).toContain('Ana words here.')
    }
    const before = JSON.stringify(store.get('responses/u_ana'))
    await ana.goto(base() + '#shelf')
    await ana.waitForSelector('.dr-results')
    await ana.keyboard.press('2')
    await new Promise(r => setTimeout(r, 400))
    expect(JSON.stringify(store.get('responses/u_ana'))).toBe(before)
  }, 90_000)
})

describe('an anonymous responses.json on claude.ai after the close', () => {
  it('counts a signed-in reviewer one time when the page has both the snapshot and Reviewer 1', async () => {
    const root = makeRepo()
    const dir = writeSample(root)
    buildReview(root, dir)
    setStatus(root, dir, 'open')
    setStatus(root, dir, 'closed')
    const rec = {
      role: 'design',
      round: 1,
      updated: '2026-12-02T10:00:00.000Z',
      answers: { shelf: { value: 'proposed', time: '2026-12-02T10:00:00.000Z' } },
      signedIn: true,
    }
    writeFileSync(
      join(dir, 'responses.json'),
      JSON.stringify({ records: [{ ...rec, reviewer: 'Reviewer 1' }] }),
    )
    buildReview(root, dir)
    const store: Store = new Map()
    store.set('meta/state', { status: 'closed', round: 1 })
    store.set('results/all', { records: [{ ...rec, reviewer: 'u_ana' }] })
    const ctx = await browser.newContext()
    await installFake(
      ctx,
      store,
      { id: 'u_ana', name: 'Ana Lee', isOwner: false },
      { u_ana: 'Ana Lee' },
    )
    const page = await ctx.newPage()
    await page.goto(pathToFileURL(`${dir}/index.html`).href + '#results')
    await page.waitForSelector('.dr-results')
    await waitFor(async () => (await text(page)).includes('Ana Lee'))
    expect(await text(page)).toContain('1 reviewer ·')
    await ctx.close()
  }, 60_000)
})

describe('the mock-up frame on one origin with the page (as on claude.ai)', () => {
  it('runs the mock-up with no access to the page or its runtime, and still gets its height', async () => {
    const root = makeRepo()
    writeFileSync(join(root, 'mock/probe.html'), PROBE)
    const review = sample()
    review.steps[0]!.variants[0]!.stage = { kind: 'mockup', src: '../../../mock/probe.html#view=x' }
    const dir = writeSample(root, review)
    buildReview(root, dir)
    setStatus(root, dir, 'open')
    const ctx = await browser.newContext()
    await ctx.route('http://review.test/**', route =>
      route.fulfill({ path: join(dir, new URL(route.request().url()).pathname) }),
    )
    await ctx.addInitScript(PARENT)
    const page = await ctx.newPage()
    await page.goto('http://review.test/index.html')
    await start(page, 'engineer', 'Ana')
    await waitFor(async () => ((await page.evaluate('window.__probes.length')) as number) > 0)
    expect(await page.evaluate('window.__probes[0]')).toEqual({
      doc: 'blocked',
      claude: 'blocked',
      hash: '#view=x',
    })
    await waitFor(async () => (await page.getAttribute('.dr-frame iframe', 'height')) === '500')
    await new Promise(r => setTimeout(r, 300))
    expect(await page.evaluate('window.__forged')).toBeUndefined()
    await ctx.close()
  }, 60_000)
})

// A mock-up that tries to reach the page and its runtime, then tells its height.
const PROBE = `<!doctype html><title>Probe</title><p>Probe</p><script>
let doc = 'blocked', claude = 'blocked';
try { void parent.document.title; doc = 'open'; } catch (e) {}
try {
  if (parent.claude) { claude = 'open'; parent.claude.use('db').then((db) => db.doc('meta/state').set({ status: 'forged' })); }
} catch (e) {}
parent.postMessage({ probe: { doc, claude, hash: location.hash } }, '*');
parent.postMessage({ skillsawHeight: 500 }, '*');
</script>`

// The top page: a runtime that records a write, and a list of the probe messages.
const PARENT = `if (window === window.top) {
  window.__probes = [];
  addEventListener('message', (e) => { if (e.data && e.data.probe) window.__probes.push(e.data.probe); });
  window.claude = { use: async (name) => name === 'db' ? { doc: () => ({ set: async (d) => { window.__forged = d; }, onSnapshot: () => () => {} }), collection: () => ({ onSnapshot: () => () => {} }) } : null };
}`

async function page$(page: Page, words: string) {
  await waitFor(async () => (await text(page)).includes(words))
}

async function waitFor(test: () => boolean | Promise<boolean>, ms = 10_000) {
  const end = Date.now() + ms
  while (!(await test())) {
    if (Date.now() > end) throw new Error('waitFor: timed out')
    await new Promise(r => setTimeout(r, 100))
  }
}
