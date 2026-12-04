import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { main } from '../../src/cli'
import type { IO } from '../../src/core/command'
import { buildReview } from '../../src/design-review/build'
import { measure } from '../../src/quality/measure'
import { writeReport } from '../../src/quality/report'
import { resolvePlaywright } from '../../src/walkthrough/playwright'
import { makeRepo as reviewRepo, sample, writeSample } from '../design-review/helpers'
import { example, onePager, walkthrough } from '../markdown/helpers'
import { fakeRun, pyRepo } from '../quality/helpers'

// The Share button on each of the nine page types: the seven kinds, a kind index and the
// knowledge base. Each one gets an axe audit of the share controls, with the panel open.
const found = resolvePlaywright(process.cwd())
const reason = found ? '' : ' (SKIPPED: cannot resolve `playwright`)'
const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

interface Page {
  goto(url: string): Promise<unknown>
  click(selector: string): Promise<void>
  waitForSelector(selector: string): Promise<unknown>
  evaluate<T>(script: string): Promise<T>
  close(): Promise<void>
}
interface Browser {
  newPage(options?: object): Promise<Page>
  close(): Promise<void>
}
interface Violation {
  id: string
  help: string
  nodes: { target: string[] }[]
}

const io = (root: string): IO => ({ cwd: root, out: () => {}, err: () => {} })

async function triage(): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'skillsaw-share-triage-'))
  const run = (...argv: string[]) => main(argv, io(root))
  await run('triage', 'new', 'acme', '--title', 'ACME triage', '--owner', 'Sam', '--date', '2026-12-01')
  writeFileSync(
    join(root, 'items.json'),
    JSON.stringify([
      {
        id: 'ACME-1',
        type: 'project',
        title: 'Billing export',
        url: 'https://tracker.example.com/ACME/project/1',
        signals: { updated: '2026-11-20', description: 'ok', owner: 'Sam', openIssues: 2, doneIssues: 1 },
      },
    ]),
  )
  await run('triage', 'add', 'docs/triage/2026-12-01-acme', '--file', 'items.json')
  await run('triage', 'build', 'docs/triage/2026-12-01-acme')
  return join(root, 'docs/triage/2026-12-01-acme/index.html')
}

describe(`the Share button of each page type${reason}`, () => {
  let browser: Browser | undefined
  // name → [file, where the button goes: the header of the page, or the top bar]
  const pages: Record<string, [string, 'header' | 'bar']> = {}

  beforeAll(async () => {
    if (!found) return
    const prd = example('prd', 'docs/prd/2026-12-01-example/index.html')
    await main(['index', 'all'], io(prd.root))
    await main(['tree', 'build'], io(prd.root))
    pages['a PRD'] = [prd.path, 'header']
    pages['an ADR'] = [example('adr', 'docs/adr/0001-example/index.html').path, 'header']
    pages['a one-pager'] = [onePager(), 'header']
    pages['a walkthrough'] = [walkthrough(), 'header']
    const rroot = reviewRepo()
    const dir = writeSample(rroot, sample({ context: 'Readers pick up held books.' }))
    buildReview(rroot, dir)
    pages['a design review'] = [`${dir}/index.html`, 'header']
    const qroot = pyRepo()
    const m = measure(qroot, { base: 'main', run: fakeRun(qroot) })
    pages['a quality report'] = [writeReport(qroot, m, undefined, { owner: 'Dev' }).path, 'header']
    pages['a triage run'] = [await triage(), 'header']
    pages['a kind index'] = [join(prd.root, 'docs/prd/index.html'), 'bar']
    pages['the knowledge base'] = [join(prd.root, 'docs/index.html'), 'bar']
    const mod = (await import(pathToFileURL(found).href)) as {
      chromium?: { launch(): Promise<Browser> }
      default?: { chromium: { launch(): Promise<Browser> } }
    }
    browser = await (mod.chromium ?? mod.default!.chromium).launch()
  }, 120_000)
  afterAll(() => browser?.close(), 60_000)

  it.skipIf(!found)(
    'puts one Share button on each page type, and the share controls pass an axe audit',
    { timeout: 180_000 },
    async () => {
      expect(Object.keys(pages)).toHaveLength(9)
      for (const [name, [file, where]] of Object.entries(pages)) {
        const page = await browser!.newPage({ viewport: { width: 1280, height: 900 } })
        await page.goto(pathToFileURL(file).href)
        await page.waitForSelector('.sk-share-btn')
        expect(await page.evaluate(`document.querySelectorAll('.sk-share-btn').length`), name).toBe(1)
        const parent =
          where === 'header' ? 'main.sheet > header > .sk-share' : '.sk-top .sk-tools > .sk-share'
        expect(await page.evaluate(`!!document.querySelector('${parent} .sk-share-btn')`), name).toBe(
          true,
        )
        // The links that the viewer gives, so the audit also reads the link fields.
        await page.evaluate(`SkillsawShare.render({ title: 'T', links: [
          { kind: 'team', url: 'https://claude.ai/artifact/0f0e#x' },
          { kind: 'public', url: 'https://example.com/docs/index.html#x' }] })`)
        await page.click('.sk-share-btn')
        expect(await page.evaluate(`document.querySelector('.sk-share-panel').hidden`), name).toBe(false)
        expect(await page.evaluate(`document.querySelectorAll('.sk-share-row input').length`), name).toBe(2)
        await page.evaluate(AXE)
        const audit = await page.evaluate<{ violations: Violation[]; passes: string[] }>(
          `axe.run({ include: [['.sk-share'], ['.sk-part-link']] }).then(r => ({
            violations: r.violations.map(v =>
              ({ id: v.id, help: v.help, nodes: v.nodes.map(n => ({ target: n.target })) })),
            passes: r.passes.map(p => p.id) }))`,
        )
        expect(audit.violations, name).toEqual([])
        // The audit read the controls: the names of the buttons and the labels of the fields.
        expect(audit.passes, name).toEqual(expect.arrayContaining(['button-name', 'label']))
        await page.close()
      }
    },
  )
})
