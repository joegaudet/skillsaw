import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { coreJs, SOURCE, TARGET } from '../../scripts/review-core.mjs'

describe('assets/design-review/core.js', () => {
  it('is the current browser copy of src/design-review/core.ts (run `pnpm build`)', () => {
    expect(readFileSync(TARGET, 'utf8')).toBe(coreJs(readFileSync(SOURCE, 'utf8')))
  })

  it('gives the same functions to a page', () => {
    const window: Record<string, unknown> = {}
    runInNewContext(readFileSync(TARGET, 'utf8'), { window })
    const core = window.ReviewCore as Record<string, unknown>
    expect(typeof core.summarize).toBe('function')
    expect(typeof core.answerProblem).toBe('function')
    expect(core.ROLES).toEqual(['engineer', 'design', 'product', 'other'])
  })
})
