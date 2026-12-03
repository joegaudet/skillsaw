import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadProfile, saveProfile } from '../../src/walkthrough/profile'
import { saveVideo } from '../../src/walkthrough/video/settings'

const repo = () => mkdtempSync(join(tmpdir(), 'skillsaw-wt-'))

describe('profile', () => {
  it('has no profile when the walkthrough section has only the video settings', () => {
    const root = repo()
    saveVideo(root, { engine: 'system', pronunciations: { Lumen: 'Loo-men' } })
    expect(loadProfile(root).exists).toBe(false)
    saveProfile(root, { baseUrl: 'http://localhost:3000' })
    expect(loadProfile(root).exists).toBe(true)
  })

  it('has defaults, and says that the repo has no profile', () => {
    const p = loadProfile(repo())
    expect(p).toMatchObject({
      exists: false,
      baseUrl: '',
      viewportWidth: 1280,
      viewportHeight: 800,
      deviceScale: 2,
      actionTimeout: 10_000,
      navigationTimeout: 60_000,
      settle: 'animations',
    })
  })

  it('keeps the default settle: `animations`, milliseconds, or 0 for no wait', () => {
    const root = repo()
    expect(saveProfile(root, { settle: 0 }).settle).toBe(0)
    expect(saveProfile(root, { settle: 400 }).settle).toBe(400)
    expect(saveProfile(root, { settle: 'animations' }).settle).toBe('animations')
    expect(loadProfile(root).settle).toBe('animations')
  })

  it('saves under `walkthrough` in the config and keeps the other keys', () => {
    const root = repo()
    saveProfile(root, { baseUrl: 'http://localhost:4000', start: ['npm', 'run', 'dev'] })
    saveProfile(root, { locale: 'en-CA' })
    const raw = JSON.parse(readFileSync(join(root, '.skillsaw/config.json'), 'utf8'))
    expect(raw.walkthrough).toEqual({
      baseUrl: 'http://localhost:4000',
      start: ['npm', 'run', 'dev'],
      locale: 'en-CA',
    })
    expect(loadProfile(root)).toMatchObject({
      exists: true,
      locale: 'en-CA',
      start: ['npm', 'run', 'dev'],
    })
  })

  it.each([
    [{ baseUrl: 'localhost:4000' }, /baseUrl/],
    [{ baseUrl: 'http://joe:pw@localhost:4000' }, /baseUrl/],
    [{ start: ['npm', 'start', '--password=hunter2'] }, /start/],
    [{ storageState: '../state.json' }, /storageState/],
    [{ signIn: 'storage-state' as const }, /storageState/],
    [{ viewportWidth: 10 }, /viewportWidth/],
    [{ navigationTimeout: 5 }, /navigationTimeout/],
    [{ start: ['pnpm', 'run', 'designs', '&&', 'vite'] }, /&&.*script file/],
    [{ start: ['cd', 'app'] }, /no shell.*script file/],
    [{ locale: 'x"y' }, /locale/],
    [{ settle: 99_999 }, /settle/],
    [{ settle: 'forever' as never }, /settle/],
  ])('refuses %j and writes nothing', (patch, pattern) => {
    const root = repo()
    expect(() => saveProfile(root, patch)).toThrow(pattern)
    expect(loadProfile(root).exists).toBe(false)
  })
})
