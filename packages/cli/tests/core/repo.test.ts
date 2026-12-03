import { describe, expect, it } from 'vitest'
import { DATE, today } from '../../src/core/repo'

describe('today', () => {
  it('gives the date of now, or of a given time, as YYYY-MM-DD in local time', () => {
    expect(today()).toMatch(DATE)
    expect(today(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})
