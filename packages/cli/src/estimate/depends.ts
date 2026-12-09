// The command side of the Depends on cell. Only the commands import it, so the estimate module
// stays free of the PRD modules.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { UsageError } from '../core/command'
import { addCellLink } from '../prd/links'
import { pageLink } from '../prd/new'
import { checkNoCycle, withDependsCell } from './estimate'
/**
 * Links each page of `targets` in the Depends on cell of the page in `dir`, then builds the page.
 * Refuses a page that is not there and a link that makes a cycle.
 */
export function addDepends(
  root: string,
  dir: string,
  targets: string[],
  build: (root: string, path: string) => unknown,
): string {
  const file = resolve(root, dir, 'index.html')
  if (!existsSync(file)) throw new UsageError(`no page at ${dir}`)
  let text = withDependsCell(readFileSync(file, 'utf8'))
  for (const target of targets)
    text = addCellLink(text, 'depends', pageLink(root, target, file, 'page'))
  checkNoCycle(file, text)
  writeFileSync(file, text)
  build(root, file)
  return file
}
