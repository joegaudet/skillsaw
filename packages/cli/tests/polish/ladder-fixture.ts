import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { main } from '../../src/cli'
import type { IO } from '../../src/core/command'

// A repo of an invented product, Fernbook: the project "Notebook Export Jobs" in the group
// Notebooks, with a one-pager and a PRD of five work items. WI-4 has a ticket.

export const OP = 'docs/one-pagers/2026-11-02-notebook-export-jobs'
export const PRD_DIR = 'docs/prd/2026-11-03-notebook-export-jobs'
export const PRD = 'prd/2026-11-03-notebook-export-jobs'
export const TICKET = 'https://linear.app/fernbook/issue/NB-104/export-dialog'
export const WORK_TITLES = [
  'ExportJob model and ExportWorker',
  'Endpoints to start and read an export job',
  'Export dialog with progress and download',
  'Retry of a failed export',
  'Clean up old export files',
]

const quiet = (root: string): IO => ({ cwd: root, out: () => {}, err: () => {} })

/** Runs the CLI in the repo. */
export const cli = (root: string, ...argv: string[]) => main(argv, quiet(root))

const card = (title: string, i: number) =>
  `  <article class="work" id="WI-${i + 1}" data-depends="" data-reqs="FR-1" data-estimate="2" data-team="Web" data-issue="${i === 3 ? TICKET : ''}">
    <h3><span class="work-id">WI-${i + 1}</span>${title}</h3>
    <p>Scope.</p>
  </article>`

/** Makes the repo, with the tree built. */
export async function ladderRepo(config: Record<string, unknown> = {}): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'skillsaw-ladder-'))
  mkdirSync(join(root, '.skillsaw'))
  writeFileSync(join(root, '.skillsaw/config.json'), JSON.stringify(config))
  const meta = ['--title', 'Notebook Export Jobs', '--owner', 'Dana Okafor']
  await cli(root, 'one-pager', 'new', 'notebook-export-jobs', ...meta, '--date', '2026-11-02')
  await cli(
    root,
    'prd',
    'new',
    'notebook-export-jobs',
    ...meta,
    '--one-pager',
    OP,
    '--date',
    '2026-11-03',
  )
  const file = join(root, PRD_DIR, 'index.html')
  const page = readFileSync(file, 'utf8').replace(
    /(<figure class="work-graph"[^>]*><\/figure>)[\s\S]*?(<\/section>)/,
    (_, fig: string, end: string) => `${fig}\n${WORK_TITLES.map(card).join('\n')}\n${end}`,
  )
  writeFileSync(file, page)
  await cli(root, 'prd', 'build', `${PRD_DIR}/index.html`)
  writeFileSync(
    join(root, 'docs/tree.json'),
    JSON.stringify(
      {
        title: 'Knowledge base',
        owner: 'Dana Okafor',
        groups: [{ id: 'notebooks', title: 'Notebooks' }],
        place: { 'one-pager/2026-11-02-notebook-export-jobs': { group: 'notebooks' } },
        published: {},
      },
      null,
      2,
    ) + '\n',
  )
  await cli(root, 'tree', 'build')
  return root
}

/** tree.json of the repo, parsed. */
export const treeJson = (root: string) =>
  JSON.parse(readFileSync(join(root, 'docs/tree.json'), 'utf8')) as {
    artifacts?: Record<string, Record<string, unknown> & { rungs: Record<string, unknown>[] }>
    [key: string]: unknown
  }
