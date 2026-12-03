import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_LIVERY, docsDir, loadConfig, saveConfig } from '../../src/core/config'
import { liveryCss, logoMarkup } from '../../src/core/livery'

function repo(config?: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 'skillsaw-'))
  if (config) {
    mkdirSync(join(dir, '.skillsaw'))
    writeFileSync(join(dir, '.skillsaw', 'config.json'), JSON.stringify(config))
  }
  return dir
}

describe('loadConfig', () => {
  it('gives the neutral livery and default folders when there is no file', () => {
    const c = loadConfig(repo())
    expect(c.exists).toBe(false)
    expect(c.livery).toEqual(DEFAULT_LIVERY)
    expect(docsDir(c, 'adr')).toBe('docs/adr')
    expect(docsDir(c, 'one-pager')).toBe('docs/one-pagers')
  })

  it('merges the file over the defaults', () => {
    const c = loadConfig(
      repo({ livery: { name: 'Acme', accent: '#e11d48' }, docs: { adr: 'adrs' } }),
    )
    expect(c.exists).toBe(true)
    expect(c.livery.name).toBe('Acme')
    expect(c.livery.accent).toBe('#e11d48')
    expect(c.livery.fontSans).toBe(DEFAULT_LIVERY.fontSans)
    expect(docsDir(c, 'adr')).toBe('adrs')
    expect(docsDir(c, 'prd')).toBe('docs/prd')
  })

  it('puts a kind with no docs key next to the other folders, not into docs/', () => {
    const c = loadConfig(
      repo({ docs: { adr: 'skillsaw/adr', prd: 'skillsaw/prd', 'one-pager': 'skillsaw/plans' } }),
    )
    expect(docsDir(c, 'design-review')).toBe('skillsaw/design-reviews')
    expect(docsDir(c, 'quality')).toBe('skillsaw/quality')
    expect(c.docsSource).toMatchObject({
      adr: 'config',
      'design-review': 'parent',
    })
    const mixed = loadConfig(repo({ docs: { adr: 'a/adr', prd: 'b/prd' } }))
    expect(docsDir(mixed, 'quality')).toBe('docs/quality')
    expect(mixed.docsSource.quality).toBe('default')
    const deep = loadConfig(repo({ docs: { adr: 'x/y/adr', prd: 'x/z/prd' } }))
    expect(docsDir(deep, 'quality')).toBe('x/quality')
  })

  it('refuses an accent that is not a hex colour', () => {
    expect(() => loadConfig(repo({ livery: { accent: 'red;}' } }))).toThrow(/accent/)
  })

  it('refuses a docs folder that leaves the repo', () => {
    expect(() => loadConfig(repo({ docs: { adr: '../out' } }))).toThrow(/docs\.adr/)
  })

  it('saves and keeps keys it does not know', () => {
    const dir = repo({ custom: { a: 1 } })
    saveConfig(dir, { livery: { name: 'Acme' } })
    const c = loadConfig(dir)
    expect(c.livery.name).toBe('Acme')
    expect(c.raw.custom).toEqual({ a: 1 })
  })
})

describe('livery', () => {
  it('writes the accent for light and dark as CSS variables', () => {
    const css = liveryCss({ ...DEFAULT_LIVERY, accent: '#e11d48', accentDark: '#fb7185' })
    expect(css).toContain('--accent:#e11d48')
    expect(css).toContain('--accent:#fb7185')
    expect(css).toContain(':root[data-theme="dark"]')
  })

  it('gives the name as the logo when there is no logo file', () => {
    expect(logoMarkup({ ...DEFAULT_LIVERY, name: 'A<b' }, '/nowhere')).toBe(
      '<span class="brand-name">A&lt;b</span>',
    )
  })

  it('inlines an SVG logo and removes scripts from it', () => {
    const dir = repo()
    writeFileSync(
      join(dir, 'logo.svg'),
      '<?xml version="1.0"?><svg onload="x()"><script>x</script><g/></svg>',
    )
    const html = logoMarkup({ ...DEFAULT_LIVERY, name: 'Acme', logo: 'logo.svg' }, dir)
    expect(html).toContain('<svg')
    expect(html).not.toContain('script')
    expect(html).not.toContain('onload')
    expect(html).toContain('Acme')
  })
})
