import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { markdownJs, SOURCE, TARGET } from '../../scripts/markdown-core.mjs'
import { parse } from '../../src/core/html'
import { toMarkdown } from '../../src/markdown/core'

describe('assets/runtime/markdown.js', () => {
  it('is the current browser copy of src/markdown/core.ts (run `pnpm build`)', () => {
    expect(readFileSync(TARGET, 'utf8')).toBe(markdownJs(readFileSync(SOURCE, 'utf8')))
  })

  it('gives a page the same Markdown as the source', () => {
    const window: Record<string, unknown> = {}
    runInNewContext(readFileSync(TARGET, 'utf8'), { window })
    const core = window.SkillsawMarkdown as { toMarkdown: typeof toMarkdown }
    const html = `<main><header><div class="overline">ADR</div><h1>Queue</h1></header>
      <ul><li>A <code>x</code> and <a href="#y">y</a><br>next</li></ul>
      <table><tr><th>a</th></tr><tr><td>b | c</td></tr></table>
      <figure class="uml" data-title="T"><script type="text/x-mermaid">
        graph TD
          A --> B
      </script></figure>
      <pre>  keep\n    indent</pre></main>`
    const tree = parse(html).findAll('main')[0]!
    expect(core.toMarkdown(tree)).toBe(toMarkdown(tree))
    expect(core.toMarkdown(tree)).toContain('```mermaid\ngraph TD\n  A --> B\n```')
    expect(core.toMarkdown(tree)).toContain('  keep\n    indent')
  })
})
