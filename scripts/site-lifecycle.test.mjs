// The lifecycle map of the marketing page: each skill and each step of the ladder has a link.
import assert from 'node:assert/strict'
import { dirname, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { kanbanView, ladderView, lifecycle } from './site-lifecycle.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const data = lifecycle(root)

describe('the links of the ladder', () => {
  const html = ladderView(data)
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])

  it('gives each skill and each step where a person is in the loop one id, used one time', () => {
    assert.equal(new Set(ids).size, ids.length)
    for (const s of data.flatMap(p => p.skills)) {
      assert.ok(ids.includes(`lc-${s.name}`), s.name)
      s.steps.forEach((_, i) => assert.ok(ids.includes(`lc-${s.name}-${i + 1}`), `${s.name} ${i + 1}`))
    }
  })

  it('has a "#" link to each id, with a label', () => {
    for (const id of ids)
      assert.match(html, new RegExp(`<a class="section-link" href="#${id}" aria-label="Link to [^"]+">#</a>`), id)
  })

  it('adds no id to the kanban board, which copies its steps into a panel', () => {
    assert.doesNotMatch(kanbanView(data), / id="lc-[a-z-]+-\d+"/)
    assert.doesNotMatch(kanbanView(data), /section-link/)
  })
})
