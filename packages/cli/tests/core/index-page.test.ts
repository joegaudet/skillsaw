import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pageRow, shortSummary, updateIndex } from '../../src/core/index-page'

const doc = (
  title: string,
  date: string,
  status = 'proposed',
) => `<!doctype html><title>${title}</title>
<h1>${title}</h1><p class="lead">The lead of ${title}. A second sentence.</p>
<dl><dd data-meta="status" data-status="${status}"><span class="tag">Proposed</span></dd>
<dd data-meta="owner">Joe</dd></dl>
<section id="changelog"><table><tbody>
<tr><td>2026-01-01</td><td>Joe</td><td>Proposed.</td></tr>
<tr><td>${date}</td><td>Joe</td><td>Changed the scope.</td></tr></tbody></table></section>`

function repo(): string {
  const root = mkdtempSync(join(tmpdir(), 'skillsaw-'))
  for (const [dir, title, date] of [
    ['0001-first', 'First', '2026-02-01'],
    ['0002-second', 'Second', '2026-03-01'],
  ] as const) {
    mkdirSync(join(root, 'docs/adr', dir), { recursive: true })
    writeFileSync(join(root, 'docs/adr', dir, 'index.html'), doc(title, date))
  }
  return root
}

describe('shortSummary', () => {
  it('keeps the first sentence and ignores an abbreviation', () => {
    expect(shortSummary('Use it, e.g. for  one thing. Then more.')).toBe(
      'Use it, e.g. for one thing.',
    )
  })
  it('cuts a long sentence at a word', () => {
    const s = shortSummary('word '.repeat(80), 40)
    expect(s.length).toBeLessThanOrEqual(40)
    expect(s.endsWith('…')).toBe(true)
  })
})

describe('pageRow', () => {
  it('reads the title, status, summary, author and newest change', () => {
    const root = repo()
    expect(pageRow(join(root, 'docs/adr/0001-first/index.html'), '0001-first')).toEqual({
      id: '0001-first',
      href: '0001-first/index.html',
      title: 'First',
      status: 'Proposed',
      state: 'proposed',
      summary: 'The lead of First.',
      author: 'Joe',
      updated: '2026-02-01',
      change: 'Changed the scope.',
    })
  })
})

describe('updateIndex', () => {
  it('writes an index page that lists each page of the kind, newest id first', () => {
    const root = repo()
    const { path, rows } = updateIndex(root, 'adr')
    expect(path).toBe(join(root, 'docs/adr/index.html'))
    expect(rows.map(r => r.id)).toEqual(['0002-second', '0001-first'])
    const html = readFileSync(path, 'utf8')
    expect(html).toContain('ADR index')
    expect(html).toContain('"href":"0002-second/index.html"')
    expect(html).toContain('--accent:')
  })

  it('writes an empty index when the folder has no pages', () => {
    const root = mkdtempSync(join(tmpdir(), 'skillsaw-'))
    const { rows, path } = updateIndex(root, 'prd')
    expect(rows).toEqual([])
    expect(readFileSync(path, 'utf8')).toContain('PRD index')
  })

  it('does not let a page title close the data script', () => {
    const root = repo()
    mkdirSync(join(root, 'docs/adr/0003-x'), { recursive: true })
    writeFileSync(
      join(root, 'docs/adr/0003-x/index.html'),
      doc('A &lt;/script&gt;&lt;b&gt; title', '2026-04-01'),
    )
    const html = readFileSync(updateIndex(root, 'adr').path, 'utf8')
    expect(html).not.toContain('</script><b>')
  })
})
