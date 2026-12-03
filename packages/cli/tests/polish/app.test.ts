import { createVerify } from 'node:crypto'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { UsageError } from '../../src/core/command'
import {
  appJwt,
  appToken,
  installation,
  readApp,
  readKey,
  type AppDeps,
} from '../../src/polish/app'
import { KEY, PUBLIC, fakeFetch } from './helpers'

const NOW = 1_800_000_000_000
const APP = { id: 42, slug: 'skillsaw-review' }

const deps = (over: Partial<AppDeps> = {}): AppDeps => ({
  fetch: fakeFetch().fetch,
  env: {},
  home: mkdtempSync(join(tmpdir(), 'polish-home-')),
  now: () => NOW,
  ...over,
})

describe('readApp', () => {
  it('reads polish.app, with the default slug, and SKILLSAW_APP_ID over the id', () => {
    expect(readApp({}, {})).toBeUndefined()
    expect(readApp({ polish: { app: { id: 42 } } }, {})).toEqual(APP)
    expect(readApp({ polish: { app: { id: 42, slug: 'saw-bot' } } }, {})).toEqual({
      id: 42,
      slug: 'saw-bot',
    })
    expect(readApp({}, { SKILLSAW_APP_ID: '9' })).toEqual({ id: 9, slug: 'skillsaw-review' })
    expect(readApp({ polish: { app: { id: 42 } } }, { SKILLSAW_APP_ID: '9' })?.id).toBe(9)
  })

  it('refuses a bad id, a bad slug, and a key in the config', () => {
    const bad =
      (app: unknown, env = {}) =>
      () =>
        readApp({ polish: { app } }, env)
    expect(bad({ id: 0 })).toThrow(/polish\.app\.id must be a positive integer/)
    expect(bad({ id: '42' })).toThrow(UsageError)
    expect(bad({ id: 1, slug: '../x' })).toThrow(/polish\.app\.slug must be/)
    expect(bad({ id: 1, keyPath: '/k.pem' })).toThrow(/polish\.app\.keyPath: .*SKILLSAW_APP_KEY/)
    expect(bad({ id: 1, pem: 'x' })).toThrow(/keys stay out of the config/)
    expect(bad(undefined, { SKILLSAW_APP_ID: 'abc' })).toThrow(/SKILLSAW_APP_ID must be/)
    expect(bad('42')).toThrow(/polish\.app must be an object/)
    expect(bad(42)).toThrow(/polish\.app must be an object/)
  })
})

describe('readKey', () => {
  it('reads the PEM text of SKILLSAW_APP_KEY, or the file it names', () => {
    expect(readKey(APP, deps({ env: { SKILLSAW_APP_KEY: KEY } }), '/repo')).toBe(KEY)
    const dir = mkdtempSync(join(tmpdir(), 'polish-key-'))
    writeFileSync(join(dir, 'app.pem'), KEY)
    expect(readKey(APP, deps({ env: { SKILLSAW_APP_KEY: 'app.pem' } }), dir)).toBe(KEY)
  })

  it('reads ~/.config/skillsaw/<slug>.pem', () => {
    const d = deps()
    mkdirSync(join(d.home, '.config/skillsaw'), { recursive: true })
    writeFileSync(join(d.home, '.config/skillsaw/skillsaw-review.pem'), KEY)
    expect(readKey(APP, d, '/repo')).toBe(KEY)
  })

  it('says what to do when the key is missing or is not a key, and never shows the key', () => {
    expect(() => readKey(APP, deps(), '/repo')).toThrow(
      /cannot find the private key of the GitHub App skillsaw-review: set SKILLSAW_APP_KEY .* or save the key at ~\/\.config\/skillsaw\/skillsaw-review\.pem/,
    )
    expect(() =>
      readKey(APP, deps({ env: { SKILLSAW_APP_KEY: '/no/such.pem' } }), '/repo'),
    ).toThrow(/SKILLSAW_APP_KEY names \/no\/such\.pem, which is not there/)
    const notKey = '-----BEGIN RSA PRIVATE KEY-----\nsecretjunk\n-----END RSA PRIVATE KEY-----'
    const fn = () => readKey(APP, deps({ env: { SKILLSAW_APP_KEY: notKey } }), '/repo')
    expect(fn).toThrow(/SKILLSAW_APP_KEY is not a PEM private key/)
    expect(fn).not.toThrow(/secretjunk/)
  })
})

describe('appJwt', () => {
  it('is an RS256 JWT of the app, from 60 s ago to 9 min from now', () => {
    const [h, p, sig] = appJwt(42, KEY, NOW).split('.')
    const json = (s: string) => JSON.parse(Buffer.from(s, 'base64url').toString())
    expect(json(h!)).toEqual({ alg: 'RS256', typ: 'JWT' })
    expect(json(p!)).toEqual({ iat: NOW / 1000 - 60, exp: NOW / 1000 + 540, iss: '42' })
    const v = createVerify('RSA-SHA256').update(`${h}.${p}`)
    expect(v.verify(PUBLIC, Buffer.from(sig!, 'base64url'))).toBe(true)
  })
})

describe('installation and appToken', () => {
  it('finds the installation with the JWT, then gets a token for the repo', async () => {
    const f = fakeFetch()
    const d = deps({ fetch: f.fetch })
    expect(await installation(APP, KEY, 'acme/widget', d)).toBe(77)
    expect(await appToken(APP, KEY, 'acme/widget', d)).toBe('ghs_secret')
    const auth = (i: number) => (f.calls[i]!.init.headers as Record<string, string>).Authorization
    expect(auth(0)).toBe(`Bearer ${appJwt(42, KEY, NOW)}`)
    const post = f.calls.at(-1)!
    expect(post.url).toBe('https://api.github.com/app/installations/77/access_tokens')
    expect(post.init.method).toBe('POST')
    expect(JSON.parse(post.init.body as string)).toEqual({ repositories: ['widget'] })
  })

  it('says to install the app on a 404, and to check the id and key on a 401', async () => {
    await expect(installation(APP, KEY, 'acme/gadget', deps())).rejects.toThrow(
      /the GitHub App skillsaw-review is not installed on acme\/gadget: install it .*https:\/\/github\.com\/apps\/skillsaw-review\/installations\/new/,
    )
    const no = fakeFetch(() => new Response('{"message":"bad"}', { status: 401 }))
    await expect(installation(APP, KEY, 'acme/widget', deps({ fetch: no.fetch }))).rejects.toThrow(
      /GitHub refused the key of the app \(HTTP 401\): check the app id 42 and the key/,
    )
  })

  it('fails, and does not post as the user, when GitHub gives no token', async () => {
    const empty = fakeFetch(u =>
      u.endsWith('/access_tokens') ? new Response('{}', { status: 201 }) : undefined,
    )
    await expect(appToken(APP, KEY, 'acme/widget', deps({ fetch: empty.fetch }))).rejects.toThrow(
      /GitHub did not give a token to the app/,
    )
  })

  it('refuses a repo that is not OWNER/NAME, and reports a network error with no secret', async () => {
    await expect(installation(APP, KEY, 'acme/../x?y', deps())).rejects.toThrow(UsageError)
    const down = (async () => {
      throw new TypeError('fetch failed')
    }) as unknown as typeof fetch
    const p = appToken(APP, KEY, 'acme/widget', deps({ fetch: down }))
    await expect(p).rejects.toThrow(/cannot reach GitHub: fetch failed/)
    await expect(p).rejects.not.toBeInstanceOf(UsageError)
  })
})
