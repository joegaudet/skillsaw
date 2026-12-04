import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { main } from '../../src/cli'
import type { IO } from '../../src/core/command'

// tree build writes the share links of each page into its crumbs block (script.sk-share).

const PRD = 'docs/prd/2026-11-03-hold-queue'
const ADR = 'docs/adr/0001-queue-store'
const URL = 'https://claude.ai/artifact/0f0e0d0c'

async function run(root: string, ...argv: string[]) {
  const io: IO = { cwd: root, out: () => {}, err: () => {} }
  expect(await main(argv, io)).toBe(0)
}

async function repo(config?: unknown): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'skillsaw-share-'))
  if (config) {
    mkdirSync(join(root, '.skillsaw'))
    writeFileSync(join(root, '.skillsaw/config.json'), JSON.stringify(config))
  }
  await run(
    root,
    'prd',
    'new',
    'hold-queue',
    '--title',
    'Hold queue',
    '--owner',
    'Ann',
    '--date',
    '2026-11-03',
  )
  await run(
    root,
    'adr',
    'new',
    'queue-store',
    '--title',
    'Queue store',
    '--owner',
    'Bo',
    '--prd',
    PRD,
    '--date',
    '2026-11-04',
  )
  await run(root, 'prd', 'build', `${PRD}/index.html`)
  return root
}

interface Share {
  key: string
  title: string
  publicBase?: string
  links: { kind: string; url: string }[]
}

const shareOf = (root: string, path: string): Share =>
  JSON.parse(
    /<script type="application\/json" class="sk-share">([\s\S]*?)<\/script>/.exec(
      readFileSync(join(root, path), 'utf8'),
    )![1]!,
  ) as Share

describe('the share links of tree build', () => {
  it('gives each page its public link under tracker.pagesUrl', async () => {
    const root = await repo({ tracker: { pagesUrl: 'https://example.com/acme/' } })
    await run(root, 'tree', 'build')
    expect(shareOf(root, `${ADR}/index.html`)).toEqual({
      key: 'adr/0001-queue-store',
      title: 'Queue store',
      publicBase: 'https://example.com/acme',
      links: [
        { kind: 'public', url: 'https://example.com/acme/docs/adr/0001-queue-store/index.html' },
      ],
    })
  })

  it('leaves the own claude.ai link of a page out, so a publish does not change the page', async () => {
    const root = await repo({ tracker: { pagesUrl: 'https://example.com/acme' } })
    await run(root, 'tree', 'build')
    const before = readFileSync(join(root, `${PRD}/index.html`), 'utf8')
    await run(root, 'tree', 'publish-record', PRD, '--url', URL)
    expect(readFileSync(join(root, `${PRD}/index.html`), 'utf8')).toBe(before)
    expect(shareOf(root, `${PRD}/index.html`).links).toEqual([
      { kind: 'public', url: 'https://example.com/acme/docs/prd/2026-11-03-hold-queue/index.html' },
    ])
  })

  it('gives a page with no published link and no pages URL no link', async () => {
    const root = await repo()
    await run(root, 'tree', 'build')
    const share = shareOf(root, `${ADR}/index.html`)
    expect(share.links).toEqual([])
    expect(share.publicBase).toBeUndefined()
  })

  it('gives the links of each kind index and of the knowledge base', async () => {
    const root = await repo({ tracker: { pagesUrl: 'https://example.com/acme' } })
    await run(root, 'tree', 'build')
    expect(shareOf(root, 'docs/prd/index.html')).toMatchObject({
      key: 'prd/index',
      title: 'Product requirements',
      links: [{ kind: 'public', url: 'https://example.com/acme/docs/prd/index.html' }],
    })
    expect(shareOf(root, 'docs/index.html')).toMatchObject({
      key: 'tree',
      links: [{ kind: 'public', url: 'https://example.com/acme/docs/index.html' }],
    })
  })
})

async function out(
  root: string,
  ...argv: string[]
): Promise<{ code: number; out: string[]; err: string[] }> {
  const o: string[] = []
  const e: string[] = []
  const code = await main(argv, { cwd: root, out: l => o.push(l), err: l => e.push(l) })
  return { code, out: o, err: e }
}

describe('tracker url --part and --team', () => {
  it('adds the id of a part to the public link', async () => {
    const root = await repo({ tracker: { pagesUrl: 'https://example.com/acme' } })
    const r = await out(root, 'tracker', 'url', PRD, '--part', 'summary')
    expect(r).toMatchObject({
      code: 0,
      out: ['https://example.com/acme/docs/prd/2026-11-03-hold-queue/index.html#summary'],
    })
  })

  it('refuses a part that the page does not have, so no ticket gets a broken link', async () => {
    const root = await repo({ tracker: { pagesUrl: 'https://example.com/acme' } })
    const r = await out(root, 'tracker', 'url', `${ADR}/index.html`, '--part', 'WI-99')
    expect(r.code).toBe(2)
    expect(r.err.join('\n')).toMatch(/no part with the id WI-99/)
  })

  it('prints the own claude.ai link of a page with --team, and its part', async () => {
    const root = await repo({ tracker: { pagesUrl: 'https://example.com/acme' } })
    const none = await out(root, 'tracker', 'url', PRD, '--team')
    expect(none.code).toBe(2)
    expect(none.err.join('\n')).toMatch(/no claude\.ai link.*tree publish-record/)
    await run(root, 'tree', 'publish-record', PRD, '--url', URL)
    expect((await out(root, 'tracker', 'url', PRD, '--team')).out).toEqual([URL])
    expect(
      (await out(root, 'tracker', 'url', `${PRD}/index.html`, '--team', '--part', 'goals')).out,
    ).toEqual([`${URL}#goals`])
  })
})
