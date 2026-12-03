import { EventEmitter } from 'node:events'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { main } from '../../src/cli'
import {
  loadPlaywright,
  playwrightDriver,
  resolvePlaywright,
  watchStyles,
} from '../../src/walkthrough/playwright'

// The real browser. It needs the `playwright` package: in this package, or in the folder that
// SKILLSAW_PLAYWRIGHT_FROM names. It also needs `npx playwright install chromium`.
const found = resolvePlaywright(process.cwd())
const reason = found
  ? ''
  : ' (SKIPPED: cannot resolve `playwright`; set SKILLSAW_PLAYWRIGHT_FROM to a folder that has it)'

const LOGIN = `<!doctype html><title>Sign in</title><body style="font:16px sans-serif;padding:40px">
<h1>Sign in</h1><form onsubmit="event.preventDefault();location.href='/home?u='+encodeURIComponent(email.value)">
<p><label>Email <input id="email" type="email"></label></p>
<p><label>Access code <input id="code" type="text"></label></p>
<button>Sign in</button></form>`
const HOME = `<!doctype html><title>Home</title><body style="font:16px sans-serif;padding:40px">
<h1>Welcome</h1><p id="who"></p><script>who.textContent = new URLSearchParams(location.search).get('u')</script>`

// Three pages with the same content. `/slow` adds its stylesheet after the load event, as a dev
// server does with a script, and the server sends that stylesheet late. `/broken` has a stylesheet
// that is not there.
const CSS = 'body{background:#0a7d32;color:#fff;font:700 40px sans-serif}'
const styledPage = (head: string) =>
  `<!doctype html><title>Styled</title>${head}<body><h1>Styled</h1>`
const PAGES: Record<string, string> = {
  '/styled': styledPage('<link rel="stylesheet" href="/app.css">'),
  '/slow': styledPage(
    `<script>addEventListener('load', () => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/slow.css'; document.head.append(l) })</script>`,
  ),
  '/broken': styledPage('<link rel="stylesheet" href="/missing.css">'),
}

const ID = '2026-01-02-sign-in'
const DIR = `docs/walkthroughs/${ID}`
const step = (highlight?: object) => ({
  id: 'form',
  title: 'Fill the form',
  actions: [
    { goto: '/' },
    { fill: { label: 'Email' }, value: 'qa@example.com' },
    { fill: { label: 'Access code' }, value: { env: 'WT_TEST_CODE' } },
  ],
  after: [{ click: { role: 'button', name: 'Sign in' } }],
  ...(highlight ? { highlight } : {}),
})

describe('watchStyles', () => {
  it('keeps the HTTP status of a stylesheet when its request then fails', () => {
    const page = new EventEmitter()
    const failed = watchStyles(page)
    const request = {
      url: () => 'http://x/site.css',
      resourceType: () => 'stylesheet',
      failure: () => ({ errorText: 'net::ERR_ABORTED' }),
    }
    page.emit('response', { url: request.url, status: () => 404, request: () => request })
    page.emit('requestfailed', request)
    expect(failed.get('http://x/site.css')).toBe('HTTP 404')
  })
})

describe(`walkthrough capture with the real Playwright${reason}`, () => {
  let server: Server
  let cwd: string
  const err: string[] = []
  const run = (...argv: string[]) =>
    main(['walkthrough', ...argv], { cwd, out: () => {}, err: l => err.push(l) })
  const write = (steps: object[]) =>
    writeFileSync(join(cwd, DIR, 'steps.json'), JSON.stringify({ audience: 'both', steps }))
  const shot = (name: string) => readFileSync(join(cwd, DIR, 'shots', name))

  beforeAll(async () => {
    server = createServer((req, res) => {
      const url = req.url ?? ''
      if (url === '/missing.css') {
        res.statusCode = 404
        return void res.end('not found')
      }
      if (url.endsWith('.css')) {
        res.setHeader('content-type', 'text/css')
        return void setTimeout(() => res.end(CSS), url === '/slow.css' ? 700 : 0)
      }
      res.setHeader('content-type', 'text/html')
      res.end(PAGES[url] ?? (url.startsWith('/home') ? HOME : LOGIN))
    })
    await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
    cwd = mkdtempSync(join(tmpdir(), 'skillsaw-wt-'))
    const port = (server.address() as AddressInfo).port
    process.env.WT_TEST_CODE = 'code-9431'
    await run(
      'profile',
      'set',
      '--base-url',
      `http://127.0.0.1:${port}`,
      '--action-timeout',
      '1500',
    )
    await run('new', 'sign-in', '--title', 'Sign in', '--owner', 'Joe', '--date', '2026-01-02')
  })
  afterAll(() => server.close())

  it.skipIf(!found)(
    'writes one screenshot for each step, at the viewport and scale of the profile',
    async () => {
      write([
        step({ role: 'button', name: 'Sign in' }),
        { id: 'home', title: 'Home', actions: [{ waitFor: { text: 'qa@example.com' } }] },
      ])
      expect(await run('capture', DIR)).toBe(0)
      const png = shot('01-form.png')
      expect(png.subarray(1, 4).toString()).toBe('PNG')
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([2560, 1600])
      expect(existsSync(join(cwd, DIR, 'shots/02-home.png'))).toBe(true)
    },
    60_000,
  )

  it.skipIf(!found)(
    'scrolls to a position, waits for a state and waits for the animations',
    async () => {
      err.length = 0
      write([
        {
          id: 'form',
          title: 'Form',
          actions: [
            { goto: '/' },
            { scroll: { role: 'button', name: 'Sign in' }, block: 'end' },
            { waitFor: { text: 'No such text' }, state: 'hidden' },
            { waitFor: { role: 'button', name: 'Sign in' }, state: 'enabled' },
          ],
          settle: 'animations',
          highlight: { label: 'Email' },
        },
      ])
      expect(await run('capture', DIR)).toBe(0)
      expect(err).toEqual([])
      write([
        {
          id: 'form',
          title: 'Form',
          actions: [{ goto: '/' }, { waitFor: { label: 'Email' }, state: 'disabled' }],
        },
      ])
      expect(await run('capture', DIR)).toBe(1)
      expect(err.join('\n')).toMatch(/"state":"disabled"/)
    },
    60_000,
  )

  it.skipIf(!found)(
    'waits for a stylesheet that comes late, and fails the step when a stylesheet does not load',
    async () => {
      err.length = 0
      const open = (url: string) => [{ id: 'form', title: 'Page', actions: [{ goto: url }] }]
      write(open('/styled'))
      expect(await run('capture', DIR)).toBe(0)
      const styled = shot('01-form.png')
      write(open('/slow'))
      expect(await run('capture', DIR)).toBe(0)
      // The screenshot of the page with the late stylesheet is the screenshot of the styled page.
      expect(shot('01-form.png').equals(styled)).toBe(true)
      expect(err).toEqual([])
      write(open('/broken'))
      expect(await run('capture', DIR)).toBe(1)
      expect(err.join('\n')).toMatch(
        /the stylesheet http:\/\/127\.0\.0\.1:\d+\/missing\.css answered HTTP 404/,
      )
      expect(err.join('\n')).toMatch(/hint: the server does not serve this URL/)
      expect(existsSync(join(cwd, DIR, 'shots/failed-01-form.png'))).toBe(true)
    },
    60_000,
  )

  it.skipIf(!found)(
    'draws the highlight on the screenshot',
    async () => {
      write([step({ role: 'button', name: 'Sign in' })])
      await run('capture', DIR)
      const marked = shot('01-form.png')
      write([step()])
      await run('capture', DIR)
      expect(shot('01-form.png').equals(marked)).toBe(false)
    },
    60_000,
  )

  it.skipIf(!found)(
    'stops at a step that fails, with exit code 1 and a screenshot of the failure',
    async () => {
      err.length = 0
      write([
        step(),
        { id: 'lost', title: 'Lost', actions: [{ click: { role: 'button', name: 'Not there' } }] },
      ])
      expect(await run('capture', DIR)).toBe(1)
      expect(err.join('\n')).toMatch(/step "lost"/)
      expect(err.join('\n')).toContain('{"click":{"role":"button","name":"Not there"}}')
      expect(err.join('\n')).not.toContain('code-9431')
      expect(existsSync(join(cwd, DIR, 'shots/failed-02-lost.png'))).toBe(true)
    },
    60_000,
  )

  it.skipIf(!found)(
    'loads the first URL once before the recording starts, so a cold server is warm for step 1',
    async () => {
      let hits = 0
      // The first answer is slow, as the first page of a dev server that compiles it.
      const cold = createServer((_, res) => {
        res.setHeader('content-type', 'text/html')
        setTimeout(() => res.end(styledPage('')), hits++ === 0 ? 2000 : 0)
      })
      await new Promise<void>(done => cold.listen(0, '127.0.0.1', done))
      const url = `http://127.0.0.1:${(cold.address() as AddressInfo).port}/`
      try {
        const pw = await loadPlaywright(process.cwd())
        const driver = await playwrightDriver(pw, {
          headed: false,
          width: 800,
          height: 600,
          scale: 1,
          locale: 'en-US',
          timeout: 5000,
          navigationTimeout: 10_000,
          storageState: '',
          record: mkdtempSync(join(tmpdir(), 'skillsaw-rec-')),
          warm: url,
        })
        expect(hits).toBe(1)
        const started = Date.now()
        await driver.act({ kind: 'goto', url, raw: '' })
        await driver.act({ kind: 'ready', raw: '' })
        expect(Date.now() - started).toBeLessThan(1000)
        await driver.close()
        expect(hits).toBe(2)
      } finally {
        cold.close()
      }
    },
    60_000,
  )
})
