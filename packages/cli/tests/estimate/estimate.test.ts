import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { main } from '../../src/cli'
import { parse } from '../../src/core/html'

async function run(argv: string[], cwd: string) {
  const out: string[] = []
  const err: string[] = []
  const code = await main(argv, { cwd, out: l => out.push(l), err: l => err.push(l) })
  return { code, out, err }
}

const IDEA = (slug: string, date: string) => `docs/ideas/${date}-${slug}`
const OP = (slug: string, date: string) => `docs/one-pagers/${date}-${slug}`
const read = (cwd: string, dir: string) => readFileSync(join(cwd, dir, 'index.html'), 'utf8')

/** Writes the guess in days on the Estimate section of a page, as the agent does. */
function guess(cwd: string, dir: string, build: number, qa: number, rollout: number) {
  const file = join(cwd, dir, 'index.html')
  writeFileSync(
    file,
    readFileSync(file, 'utf8').replace(
      /<section id="estimate"[^>]*>/,
      `<section id="estimate" data-build="${build}" data-qa="${qa}" data-rollout="${rollout}">`,
    ),
  )
}

async function repo() {
  const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-'))
  for (const [slug, date] of [
    ['search', '2026-03-01'],
    ['tags', '2026-03-02'],
  ] as const) {
    const r = await run(
      ['idea', 'new', slug, '--title', `The ${slug}`, '--owner', 'Sam', '--date', date],
      cwd,
    )
    expect(r.code).toBe(0)
  }
  return cwd
}

const ganttRows = (text: string) =>
  parse(text)
    .findAll('li', 'gantt-row')
    .map(li => ({
      title: li.findAll('a')[0]?.text() ?? li.findAll('b')[0]?.text(),
      segs: li.findAll('span', 'seg').map(s => `${s.attrs.class}:${s.attrs['data-days']}`),
      start: li.attrs['data-start'],
      end: li.attrs['data-end'],
    }))

describe('the Estimate section', () => {
  it('is in a new idea, with a free-text guess, a Depends on cell and an empty chart', async () => {
    const cwd = await repo()
    const html = read(cwd, IDEA('search', '2026-03-01'))
    expect(html).toContain('<dd data-meta="depends">None</dd>')
    expect(html).toMatch(
      /<section id="estimate">\s*<h2>estimate<\/h2>\s*<div class="authored todo" data-author="human" data-ste="off">/,
    )
    expect(html).toContain('<!-- skillsaw:gantt --><!-- /skillsaw:gantt -->')
  })

  it('is in a new release one-pager too', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    await run(['one-pager', 'new', 'tags', '--title', 'Tags', '--owner', 'Sam'], cwd)
    const html = readFileSync(
      join(cwd, 'docs/one-pagers', `${new Date().toISOString().slice(0, 10)}-tags`, 'index.html'),
      'utf8',
    )
    expect(html).toContain('<dd data-meta="depends">None</dd>')
    expect(html).toContain('<section id="estimate">')
  })
})

describe('the Gantt chart', () => {
  it('draws one bar with a block for build, Q/A and rollout, from the date of the folder', async () => {
    const cwd = await repo()
    const dir = IDEA('search', '2026-03-01')
    guess(cwd, dir, 10, 3, 2)
    expect((await run(['idea', 'build', dir], cwd)).code).toBe(0)
    const html = read(cwd, dir)
    expect(ganttRows(html)).toEqual([
      {
        title: 'The search',
        segs: ['seg build:10', 'seg qa:3', 'seg rollout:2'],
        start: '2026-03-01',
        end: '2026-03-16',
      },
    ])
    expect(html).toContain('Delivery in 15 days, on 2026-03-16.')
  })

  it('starts a page after the end of each page that it depends on', async () => {
    const cwd = await repo()
    const search = IDEA('search', '2026-03-01')
    const tags = IDEA('tags', '2026-03-02')
    guess(cwd, search, 10, 3, 2)
    guess(cwd, tags, 4, 2, 1)
    const dep = await run(['idea', 'depends', tags, search], cwd)
    expect(dep.code).toBe(0)
    const html = read(cwd, tags)
    expect(html).toContain(
      '<dd data-meta="depends"><a href="../2026-03-01-search/index.html">The search</a></dd>',
    )
    expect(ganttRows(html)).toEqual([
      {
        title: 'The search',
        segs: ['seg build:10', 'seg qa:3', 'seg rollout:2'],
        start: '2026-03-01',
        end: '2026-03-16',
      },
      {
        title: 'The tags',
        segs: ['seg build:4', 'seg qa:2', 'seg rollout:1'],
        start: '2026-03-16',
        end: '2026-03-23',
      },
    ])
    expect(html).toContain('Delivery in 22 days, on 2026-03-23.')
    expect((await run(['idea', 'check', tags], cwd)).out.join('\n')).not.toContain('estimate')
  })

  it('lets a release one-pager depend on an idea, with --after on new', async () => {
    const cwd = await repo()
    const search = IDEA('search', '2026-03-01')
    guess(cwd, search, 10, 3, 2)
    await run(['idea', 'build', search], cwd)
    const r = await run(
      [
        'one-pager',
        'new',
        'tags',
        '--title',
        'Tags',
        '--owner',
        'Sam',
        '--date',
        '2026-03-05',
        '--after',
        search,
      ],
      cwd,
    )
    expect(r.code).toBe(0)
    const op = OP('tags', '2026-03-05')
    guess(cwd, op, 5, 2, 2)
    await run(['one-pager', 'build', op], cwd)
    expect(ganttRows(read(cwd, op)).map(r => [r.title, r.start, r.end])).toEqual([
      ['The search', '2026-03-01', '2026-03-16'],
      ['Tags', '2026-03-16', '2026-03-25'],
    ])
  })
})

describe('the estimate check', () => {
  const problems = async (cwd: string, dir: string, kind = 'idea') =>
    (await run([kind, 'check', dir], cwd)).out.join('\n')

  it('fails when the chart is out of date after a dependency changes its guess', async () => {
    const cwd = await repo()
    const search = IDEA('search', '2026-03-01')
    const tags = IDEA('tags', '2026-03-02')
    guess(cwd, search, 10, 3, 2)
    guess(cwd, tags, 4, 2, 1)
    await run(['idea', 'depends', tags, search], cwd)
    guess(cwd, search, 20, 3, 2)
    expect(await problems(cwd, tags)).toContain('the Gantt chart is out of date')
    await run(['idea', 'build', tags], cwd)
    expect(await problems(cwd, tags)).not.toContain('Gantt')
  })

  it('refuses a cycle, a link to no page, and a dependency with no estimate', async () => {
    const cwd = await repo()
    const search = IDEA('search', '2026-03-01')
    const tags = IDEA('tags', '2026-03-02')
    guess(cwd, tags, 4, 2, 1)
    expect((await run(['idea', 'depends', tags, search], cwd)).code).toBe(0)
    expect(await problems(cwd, tags)).toContain('has no estimate')
    guess(cwd, search, 10, 3, 2)
    const cycle = await run(['idea', 'depends', search, tags], cwd)
    expect(cycle.code).toBe(2)
    expect(cycle.err.join('\n')).toContain('cycle')
    const file = join(cwd, tags, 'index.html')
    writeFileSync(
      file,
      readFileSync(file, 'utf8').replaceAll('../2026-03-01-search/', '../2026-03-01-nothing/'),
    )
    expect(await problems(cwd, tags)).toContain('links no page')
  })

  it('wants whole numbers of days, and a guess over 0 days', async () => {
    const cwd = await repo()
    const search = IDEA('search', '2026-03-01')
    guess(cwd, search, 0, 0, 0)
    expect(await problems(cwd, search)).toContain('section#estimate needs')
    const file = join(cwd, search, 'index.html')
    writeFileSync(file, read(cwd, search).replace('data-qa="0"', 'data-qa="two"'))
    expect(await problems(cwd, search)).toContain('data-qa')
  })

  it('accepts a release one-pager with no Estimate section and no Depends on cell', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    await run(['one-pager', 'new', 'tags', '--title', 'Tags', '--owner', 'Sam'], cwd)
    const dir = `docs/one-pagers/${new Date().toISOString().slice(0, 10)}-tags`
    const file = join(cwd, dir, 'index.html')
    writeFileSync(
      file,
      read(cwd, dir)
        .replace(/<section id="estimate">[\s\S]*?<\/section>\n*/, '')
        .replace(/<div><dt>Depends on<\/dt>.*?<\/div>\n/, ''),
    )
    expect(await problems(cwd, dir, 'one-pager')).not.toMatch(/estimate|depends|Gantt/)
  })
})
