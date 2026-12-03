import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { checkFile as checkAdr, newAdr } from '../../src/adr/adr'
import { UsageError } from '../../src/core/command'
import {
  buildPageText,
  checkFile as checkOnePager,
  newOnePager,
} from '../../src/one-pager/one-pager'
import { buildPage } from '../../src/prd/build'
import { checkFile as checkPrd } from '../../src/prd/check'
import { addCellLink } from '../../src/prd/links'
import { newPrd } from '../../src/prd/new'
import { has, makeRepo } from './helpers'

const LINK = '<a href="../x/index.html">X</a>'

describe('addCellLink', () => {
  const page = (cell: string) =>
    `<h1>T</h1>\n<dl>\n  <dd data-meta="owner">None</dd>\n  <dd data-meta="prd">${cell}</dd>\n</dl>\n<p>None</p>\n`

  it('replaces None, and changes no other byte of the page', () => {
    expect(addCellLink(page('None'), 'prd', LINK)).toBe(page(LINK))
    expect(addCellLink(page(' None\n'), 'prd', LINK)).toBe(page(LINK))
    expect(addCellLink(page(''), 'prd', LINK)).toBe(page(LINK))
  })

  it('adds the link after the links that are there', () => {
    const old = '<a href="../y/index.html">Y</a>'
    expect(addCellLink(page(old), 'prd', LINK)).toBe(page(`${old}, ${LINK}`))
  })

  it('gives the same text when the cell has the link already', () => {
    const once = addCellLink(page('None'), 'prd', LINK)
    expect(addCellLink(once, 'prd', LINK)).toBe(once)
    const other = page('<a href="../x/index.html">Other text</a>')
    expect(addCellLink(other, 'prd', LINK)).toBe(other)
  })

  it('refuses a page with no cell of that name', () => {
    expect(() => addCellLink('<h1>T</h1>', 'prd', LINK)).toThrow(UsageError)
  })
})

describe('the links between a one-pager and a PRD', () => {
  let root: string
  let onePager: string
  let prd: string
  const OP_DIR = 'docs/one-pagers/2026-10-20-sample'
  const onePagerProblems = () => checkOnePager(root, onePager)
  const prdProblems = () => checkPrd(prd, root)
  const edit = (path: string, from: string | RegExp, to: string) =>
    writeFileSync(path, readFileSync(path, 'utf8').replace(from, to))
  const linkProblems = (errors: string[]) => errors.filter(e => /link/.test(e))

  beforeEach(() => {
    root = makeRepo()
    onePager = newOnePager(root, {
      slug: 'sample',
      title: 'Sample',
      owner: 'Joe',
      date: '2026-10-20',
    })
    prd = newPrd(root, {
      slug: 'sample',
      title: 'Sample <PRD>',
      owner: 'Joe',
      date: '2026-10-23',
      onePager: OP_DIR,
    })
  })

  it('prd new writes the link to the PRD into the one-pager, and builds the one-pager', () => {
    const text = readFileSync(onePager, 'utf8')
    expect(text).toContain(
      '<dd data-meta="prd"><a href="../../prd/2026-10-23-sample/index.html">Sample &lt;PRD&gt;</a></dd>',
    )
    expect(buildPageText(text, root)).toBe(text)
    expect(linkProblems(onePagerProblems())).toEqual([])
    expect(linkProblems(prdProblems())).toEqual([])
  })

  it('prd new adds to the links that the one-pager has', () => {
    newPrd(root, {
      slug: 'second',
      title: 'Second',
      owner: 'Joe',
      date: '2026-10-24',
      onePager: OP_DIR,
    })
    expect(readFileSync(onePager, 'utf8')).toContain(
      '<dd data-meta="prd"><a href="../../prd/2026-10-23-sample/index.html">Sample &lt;PRD&gt;</a>, ' +
        '<a href="../../prd/2026-10-24-second/index.html">Second</a></dd>',
    )
    expect(linkProblems(onePagerProblems())).toEqual([])
  })

  it('prd new writes no PRD when the one-pager has no PRD cell', () => {
    edit(onePager, /<dd data-meta="prd">.*?<\/dd>/, '')
    const opts = { slug: 'third', title: 'T', owner: 'J', date: '2026-10-25', onePager: OP_DIR }
    expect(() => newPrd(root, opts)).toThrow(/data-meta="prd"/)
    expect(() => readFileSync(join(root, 'docs/prd/2026-10-25-third/index.html'))).toThrow()
  })

  it('the two checks fail when the one-pager does not link the PRD that names it', () => {
    edit(onePager, /<dd data-meta="prd">.*?<\/dd>/, '<dd data-meta="prd">None</dd>')
    expect(has(onePagerProblems(), 'PRD', '2026-10-23-sample', 'two directions')).toBe(true)
    expect(has(prdProblems(), 'one-pager', 'two directions')).toBe(true)
  })

  it('the two checks fail when the PRD does not name the one-pager that links it', () => {
    edit(prd, /<dd data-meta="one-pager">.*?<\/dd>/, '<dd data-meta="one-pager">None</dd>')
    expect(has(onePagerProblems(), 'PRD', 'two directions')).toBe(true)
    expect(has(prdProblems(), 'one-pager', '2026-10-20-sample', 'two directions')).toBe(true)
  })

  it('one-pager check fails for a link that does not point to a PRD page', () => {
    const cell = (href: string) =>
      edit(
        onePager,
        /<dd data-meta="prd">.*?<\/dd>/,
        `<dd data-meta="prd"><a href="${href}">P</a></dd>`,
      )
    cell('../../prd/2026-01-01-gone/index.html')
    expect(has(onePagerProblems(), 'PRD link', '2026-01-01-gone')).toBe(true)
    cell('../../../src/app.py')
    expect(has(onePagerProblems(), 'PRD link', 'src/app.py')).toBe(true)
    cell('https://example.com/prd')
    expect(has(onePagerProblems(), 'PRD link', 'example.com')).toBe(true)
  })
})

describe('the links between an ADR and a PRD', () => {
  it('adr new adds the ADR to Related of the PRD and builds the PRD, so adr check finds no link problem', () => {
    const root = makeRepo()
    const prd = newPrd(root, { slug: 'sample', title: 'Sample', owner: 'Joe', date: '2026-10-23' })
    const opts = {
      title: 'Queue & Choice',
      owner: 'Joe',
      date: '2026-10-24',
      prd: 'docs/prd/2026-10-23-sample',
    }
    const adr = newAdr(root, { slug: 'queue-choice', ...opts })
    const first = '<a href="../../adr/0001-queue-choice/index.html">ADR-0001 Queue &amp; Choice</a>'
    let text = readFileSync(prd, 'utf8')
    expect(text).toContain(`<dd data-meta="related">${first}</dd>`)
    expect(buildPage(text, root)).toBe(text)
    expect(checkAdr(adr, root).filter(e => /PRD|Related/.test(e))).toEqual([])

    newAdr(root, { slug: 'cache-choice', ...opts })
    text = readFileSync(prd, 'utf8')
    expect(text).toContain(
      `<dd data-meta="related">${first}, <a href="../../adr/0002-cache-choice/index.html">ADR-0002 Queue &amp; Choice</a></dd>`,
    )
  })

  it('adr new writes no ADR when the PRD has no Related cell', () => {
    const root = makeRepo()
    const prd = newPrd(root, { slug: 'sample', title: 'Sample', owner: 'Joe', date: '2026-10-23' })
    writeFileSync(prd, readFileSync(prd, 'utf8').replace(/<dd data-meta="related">.*?<\/dd>/, ''))
    const opts = {
      slug: 'x',
      title: 'X',
      owner: 'Joe',
      date: '2026-10-24',
      prd: 'docs/prd/2026-10-23-sample',
    }
    expect(() => newAdr(root, opts)).toThrow(/data-meta="related"/)
    expect(() => readFileSync(join(root, 'docs/adr/0001-x/index.html'))).toThrow()
  })
})
