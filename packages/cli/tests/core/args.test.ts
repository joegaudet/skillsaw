import { describe, expect, it } from 'vitest'
import { parseArgs, required } from '../../src/core/args'
import { UsageError } from '../../src/core/command'

describe('parseArgs', () => {
  it('splits positionals, value flags and boolean flags', () => {
    const a = parseArgs(['new', 'my-slug', '--title', 'A title', '--dry-run', '--n=3'], {
      booleans: ['dry-run'],
    })
    expect(a.positionals).toEqual(['new', 'my-slug'])
    expect(a.flags).toEqual({ title: 'A title', 'dry-run': true, n: '3' })
  })

  it('throws when a value flag has no value', () => {
    expect(() => parseArgs(['--title'])).toThrow(/--title needs a value/)
    expect(() => parseArgs(['--title'])).toThrow(UsageError)
  })

  it('throws a usage error when a necessary flag is absent', () => {
    expect(() => required(parseArgs([]), 'owner')).toThrow(UsageError)
  })
})
