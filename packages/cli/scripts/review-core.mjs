// Writes assets/design-review/core.js, the browser copy of src/design-review/core.ts.
// The page of a design review and the CLI then use the same logic. `pnpm build` runs this file,
// and tests/design-review/core-asset.test.ts fails when the copy is not current.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const pkg = join(dirname(fileURLToPath(import.meta.url)), '..')
export const SOURCE = join(pkg, 'src', 'design-review', 'core.ts')
export const TARGET = join(pkg, 'assets', 'design-review', 'core.js')

/** The browser script for the TypeScript source: one global, `ReviewCore`, with each export. */
export function coreJs(source) {
  const js = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
  }).outputText
  const names = [...js.matchAll(/^export (?:function|const) (\w+)/gm)].map(m => m[1])
  const body = js.replace(/^export (?=function|const)/gm, '').replace(/^export \{\};?\n?/m, '')
  return (
    `// Generated from src/design-review/core.ts by scripts/review-core.mjs. Do not edit.\n` +
    `window.ReviewCore = (() => {\n${body.trim()}\nreturn { ${names.join(', ')} };\n})();\n`
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(TARGET, coreJs(readFileSync(SOURCE, 'utf8')))
}
