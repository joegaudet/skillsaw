// Writes assets/runtime/markdown.js, the browser copy of src/markdown/core.ts. Each page gets
// it from `buildText`, and base.js calls it when the reader opens the Markdown of the page.
// `pnpm build` runs this file, and tests/markdown/core-asset.test.ts fails when the copy is not
// current.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { browserCopy } from './review-core.mjs'

const pkg = join(dirname(fileURLToPath(import.meta.url)), '..')
export const SOURCE = join(pkg, 'src', 'markdown', 'core.ts')
export const TARGET = join(pkg, 'assets', 'runtime', 'markdown.js')

/** The browser script for the TypeScript source: one global, `SkillsawMarkdown`, with each export. */
export function markdownJs(source) {
  return browserCopy(
    source,
    'SkillsawMarkdown',
    'src/markdown/core.ts',
    'scripts/markdown-core.mjs',
    {
      compact: true,
    },
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(TARGET, markdownJs(readFileSync(SOURCE, 'utf8')))
}
