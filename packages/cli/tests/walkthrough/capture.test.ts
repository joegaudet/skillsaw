import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { UsageError } from '../../src/core/command'
import { capture, firstUrl, preflight, StepError, type Driver } from '../../src/walkthrough/capture'
import { parseSteps } from '../../src/walkthrough/steps'

const FILE = parseSteps(
  JSON.stringify({
    audience: 'both',
    steps: [
      {
        id: 'open',
        title: 'Open',
        actions: [{ goto: '/login' }, { fill: { label: 'Password' }, value: { env: 'WT_PW' } }],
        after: [{ click: { role: 'button', name: 'Sign in' } }],
        highlight: { role: 'button', name: 'Sign in' },
      },
      { id: 'home', title: 'Home', actions: [{ waitFor: { text: 'Welcome' } }] },
      { id: 'last', title: 'Last', actions: [{ click: { text: 'More' } }] },
    ],
  }),
)

function fake(failOn?: string, message?: string) {
  const calls: string[] = []
  const driver: Driver = {
    async act(a) {
      if (a.kind === failOn)
        throw new Error(message ?? `Timeout. Call log: fill("${a.value ?? ''}") s3cret`)
      // The wait for the page before each screenshot is in each run. Only its own tests list it.
      if (a.kind === 'ready' && !calls.includes('with-ready')) return
      calls.push(
        `${a.kind}:${a.url ?? a.ms ?? JSON.stringify(a.target)}${a.secret ? ':secret' : ''}${a.value ? '=' + a.value : ''}`,
      )
    },
    async shot(path, mark) {
      calls.push(`shot:${path.split('/shots/')[1]}${mark ? `:mark ${mark.n} ${mark.color}` : ''}`)
    },
    async close() {},
  }
  return { calls, driver }
}

const opts = (more: object = {}) => ({
  dir: mkdtempSync(join(tmpdir(), 'skillsaw-wt-')),
  baseUrl: 'http://localhost:4000/app/',
  accent: '#e11d48',
  env: { WT_PW: 's3cret' },
  log: () => {},
  ...more,
})

describe('capture', () => {
  it('starts the pace of each step before its actions and holds after its screenshot', async () => {
    const { calls, driver } = fake()
    const pace = {
      start: (i: number) => void calls.push(`start ${i}`),
      hold: async (i: number) => void calls.push(`hold ${i}`),
    }
    await capture(FILE, driver, opts({ pace }))
    expect(calls.slice(0, 7)).toEqual([
      'start 0',
      'goto:http://localhost:4000/app/login',
      'fill:{"label":"Password"}:secret=s3cret',
      'animations:undefined',
      'shot:01-open.png:mark 1 #e11d48',
      'hold 0',
      'click:{"role":"button","name":"Sign in"}',
    ])
    expect(calls.filter(c => /^(start|hold)/.test(c))).toEqual([
      'start 0',
      'hold 0',
      'start 1',
      'hold 1',
      'start 2',
      'hold 2',
    ])
  })

  it('runs the actions, takes the screenshot with the mark, then runs the `after` actions', async () => {
    const { calls, driver } = fake()
    const shots = await capture(FILE, driver, opts())
    expect(calls).toEqual([
      'goto:http://localhost:4000/app/login',
      'fill:{"label":"Password"}:secret=s3cret',
      'animations:undefined',
      'shot:01-open.png:mark 1 #e11d48',
      'click:{"role":"button","name":"Sign in"}',
      'waitFor:{"text":"Welcome"}',
      'animations:undefined',
      'shot:02-home.png',
      'click:{"text":"More"}',
      'animations:undefined',
      'shot:03-last.png',
    ])
    expect(shots.map(s => s.split('/shots/')[1])).toEqual([
      '01-open.png',
      '02-home.png',
      '03-last.png',
    ])
  })

  it('with one step id, runs the steps before it with no screenshot and stops after it', async () => {
    const { calls, driver } = fake()
    await capture(FILE, driver, opts({ only: 'home' }))
    expect(calls.filter(c => c.startsWith('shot'))).toEqual(['shot:02-home.png'])
    expect(calls.at(-1)).toBe('shot:02-home.png')
  })

  it('puts a second set into a subfolder', async () => {
    const { calls, driver } = fake()
    await capture(FILE, driver, opts({ sub: 'phone', only: 'open' }))
    expect(calls).toContain('shot:phone/01-open.png:mark 1 #e11d48')
  })

  it('stops at a step that fails, with the step, the action, the error and a screenshot', async () => {
    const { calls, driver } = fake('fill')
    const lines: string[] = []
    const err = await capture(FILE, driver, opts({ log: (l: string) => lines.push(l) })).catch(
      e => e,
    )
    expect(err).toBeInstanceOf(StepError)
    expect(err.message).toContain('step "open"')
    expect(err.message).toContain('{"fill":{"label":"Password"},"value":{"env":"WT_PW"}}')
    expect(err.message).toContain('Timeout')
    expect(err.message).toContain('failed-01-open.png')
    expect(calls.at(-1)).toBe('shot:failed-01-open.png')
    // The value of the env variable is in the error of the browser. It must not come out.
    expect(err.message + lines.join()).not.toContain('s3cret')
  })
})

describe('capture, the page is ready before a screenshot', () => {
  it('waits for the page after each goto and before each screenshot', async () => {
    const { calls, driver } = fake()
    calls.push('with-ready')
    await capture(FILE, driver, opts({ only: 'home', settle: 0 }))
    expect(calls.slice(1)).toEqual([
      'goto:http://localhost:4000/app/login',
      'ready:undefined',
      'fill:{"label":"Password"}:secret=s3cret',
      'click:{"role":"button","name":"Sign in"}',
      'waitFor:{"text":"Welcome"}',
      'ready:undefined',
      'shot:02-home.png',
    ])
  })

  it('fails the step when a stylesheet did not load, and keeps the failure screenshot', async () => {
    const { calls, driver } = fake(
      'ready',
      'the stylesheet http://localhost:4000/app/app.css did not load',
    )
    const err = await capture(FILE, driver, opts()).catch(e => e)
    expect(err).toBeInstanceOf(StepError)
    expect(err.message).toContain('step "open"')
    expect(err.message).toContain('action: {"goto":"/login"}')
    expect(err.message).toContain('the stylesheet http://localhost:4000/app/app.css did not load')
    expect(calls.at(-1)).toBe('shot:failed-01-open.png')
    expect(calls.some(c => c.startsWith('shot:01-'))).toBe(false)
  })
})

describe('capture, settle and old failure screenshots', () => {
  const one = (more: object) =>
    parseSteps(
      JSON.stringify({
        audience: 'qa',
        steps: [{ id: 'a', title: 'A', actions: [{ goto: '/' }], ...more }],
      }),
    )

  it('waits for the settle of a step after its actions and before the screenshot', async () => {
    const ms = fake()
    await capture(one({ settle: 300 }), ms.driver, opts())
    expect(ms.calls).toEqual(['goto:http://localhost:4000/app/', 'wait:300', 'shot:01-a.png'])
    const anim = fake()
    await capture(one({ settle: 'animations' }), anim.driver, opts())
    expect(anim.calls).toEqual([
      'goto:http://localhost:4000/app/',
      'animations:undefined',
      'shot:01-a.png',
    ])
  })

  it('waits for the animations by default, and `"settle": 0` turns the wait off for a step', async () => {
    const byDefault = fake()
    await capture(one({}), byDefault.driver, opts())
    expect(byDefault.calls).toEqual([
      'goto:http://localhost:4000/app/',
      'animations:undefined',
      'shot:01-a.png',
    ])
    const off = fake()
    await capture(one({ settle: 0 }), off.driver, opts())
    expect(off.calls).toEqual(['goto:http://localhost:4000/app/', 'shot:01-a.png'])
  })

  it('uses the settle of the profile for a step that has none', async () => {
    const profile = fake()
    await capture(one({}), profile.driver, opts({ settle: 250 }))
    expect(profile.calls).toEqual(['goto:http://localhost:4000/app/', 'wait:250', 'shot:01-a.png'])
    const none = fake()
    await capture(one({}), none.driver, opts({ settle: 0 }))
    expect(none.calls).toEqual(['goto:http://localhost:4000/app/', 'shot:01-a.png'])
    const step = fake()
    await capture(one({ settle: 'animations' }), step.driver, opts({ settle: 0 }))
    expect(step.calls).toContain('animations:undefined')
  })

  it('says that the server may still be starting when the first page load fails', async () => {
    const first = await capture(FILE, fake('goto').driver, opts()).catch(e => e)
    expect(first.message).toMatch(/first page load/)
    expect(first.message).toMatch(/may still be starting/)
    expect(first.message).toMatch(/--navigation-timeout/)
    const later = parseSteps(
      JSON.stringify({
        audience: 'qa',
        steps: [{ id: 'a', title: 'A', actions: [{ click: { text: 'x' } }, { goto: '/b' }] }],
      }),
    )
    const second = await capture(later, fake('click').driver, opts()).catch(e => e)
    expect(second.message).not.toMatch(/navigation-timeout/)
  })

  it('says that the server does not serve a stylesheet that answered with an HTTP error', async () => {
    const message =
      'the stylesheet http://localhost:4000/site.css answered HTTP 404, so the page has no complete styles'
    const e = await capture(FILE, fake('ready', message).driver, opts()).catch(e => e)
    expect(e.message).toContain(message)
    expect(e.message).toMatch(/hint: the server does not serve this URL/)
    expect(e.message).toMatch(/static files/)
    expect(e.message).not.toMatch(/may still be starting/)
  })

  it('gives the first URL of the steps, for the load before a recording', () => {
    expect(firstUrl(FILE, 'http://localhost:4000/app')).toBe('http://localhost:4000/app/login')
    const none = parseSteps(
      JSON.stringify({ audience: 'qa', steps: [{ id: 'a', title: 'A', actions: [] }] }),
    )
    expect(firstUrl(none, 'http://localhost:4000/app')).toBeUndefined()
  })

  it('deletes the old failure screenshots when the run passes, and keeps them when it fails', async () => {
    const o = opts()
    mkdirSync(join(o.dir, 'shots'))
    const old = join(o.dir, 'shots/failed-01-open.png')
    const real = join(o.dir, 'shots/01-open.png')
    writeFileSync(old, 'PNG')
    writeFileSync(real, 'PNG')
    await capture(FILE, fake('fill').driver, o).catch(() => {})
    expect(existsSync(old)).toBe(true)
    await capture(FILE, fake().driver, o)
    expect(existsSync(old)).toBe(false)
    expect(existsSync(real)).toBe(true)
  })
})

describe('preflight', () => {
  const one = (action: object, more: object = {}) =>
    parseSteps(
      JSON.stringify({
        audience: 'qa',
        steps: [{ id: 'a', title: 'A', actions: [action] }],
        ...more,
      }),
    )

  it('refuses a goto that is not below the base URL', () => {
    for (const url of [
      'https://evil.example/',
      'http://localhost:4000/other',
      'javascript:alert(1)',
      'file:///etc/passwd',
    ]) {
      expect(() => preflight(one({ goto: url }), 'http://localhost:4000/app/', {})).toThrow(
        UsageError,
      )
    }
    expect(() =>
      preflight(one({ goto: 'settings' }), 'http://localhost:4000/app/', {}),
    ).not.toThrow()
  })

  it('permits an origin that the steps file lists', () => {
    const f = one(
      { goto: 'https://id.example.com/login' },
      { allowOrigins: ['https://id.example.com'] },
    )
    expect(() => preflight(f, 'http://localhost:4000/', {})).not.toThrow()
  })

  it('names each env variable that has no value, and does not need a step to fail first', () => {
    const f = one({ fill: { label: 'Password' }, value: { env: 'WT_PW' } })
    expect(() => preflight(f, 'http://localhost:4000/', {})).toThrow(/WT_PW/)
  })

  it('refuses a steps file with no steps and a step id that is not there', () => {
    expect(() =>
      preflight(parseSteps('{"audience":"qa","steps":[]}'), 'http://localhost:4000/', {}),
    ).toThrow(/no steps/)
    expect(() => preflight(one({ goto: '/' }), 'http://localhost:4000/', {}, 'nope')).toThrow(
      /nope/,
    )
  })
})
