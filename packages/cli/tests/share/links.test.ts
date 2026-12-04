import { describe, expect, it } from 'vitest'
import { pageLink, withPart } from '../../src/share/links'

describe('pageLink', () => {
  it('names a page by its kind and its folder', () => {
    expect(pageLink('prd/2026-12-04-kb-bundle')).toBe('prd-2026-12-04-kb-bundle')
    expect(pageLink('adr/0003-scaled-scroll')).toBe('adr-0003-scaled-scroll')
    expect(pageLink('design-review/2026-12-03-voice')).toBe('design-review-2026-12-03-voice')
  })

  it('names a kind index by its kind, and the knowledge base by nothing', () => {
    expect(pageLink('prd/index')).toBe('prd')
    expect(pageLink('tree')).toBe('')
  })

  it('adds a part after two hyphens', () => {
    expect(pageLink('prd/2026-12-04-kb-bundle', 'WI-6')).toBe('prd-2026-12-04-kb-bundle--WI-6')
    expect(pageLink('tree', 'whats-new')).toBe('whats-new')
  })
})

describe('withPart', () => {
  it('adds the part as the hash of a link with no hash', () => {
    expect(withPart('https://example.com/docs/prd/x/index.html', 'rollout')).toBe(
      'https://example.com/docs/prd/x/index.html#rollout',
    )
    expect(withPart('https://claude.ai/artifact/abc#', 'FR-1')).toBe(
      'https://claude.ai/artifact/abc#FR-1',
    )
  })

  it('adds the part after two hyphens to a link that has a page link', () => {
    expect(withPart('https://claude.ai/artifact/abc#prd-x', 'WI-6')).toBe(
      'https://claude.ai/artifact/abc#prd-x--WI-6',
    )
  })

  it('gives the link as it is with no part', () => {
    expect(withPart('https://example.com/a#prd-x', '')).toBe('https://example.com/a#prd-x')
  })
})
