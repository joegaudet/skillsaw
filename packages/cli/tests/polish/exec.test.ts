import { describe, expect, it } from 'vitest'
import { realExec } from '../../src/polish/exec'

describe('realExec', () => {
  it('merges the given env over the env of the process', () => {
    const print = ['-e', 'process.stdout.write(`${process.env.GH_TOKEN}:${!!process.env.PATH}`)']
    expect(realExec(process.execPath, print, undefined, { GH_TOKEN: 'ghs_x' })?.stdout).toBe(
      'ghs_x:true',
    )
  })
})
