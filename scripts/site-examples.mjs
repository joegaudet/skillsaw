// Copies the example artifacts of a real run into site/examples.
//
//   node scripts/site-examples.mjs <source folder> [target folder]
//
// The copy has the folder layout of a host repo, `skillsaw/<kind>/<id>/`, so each relative
// link of a page (`../../prd/<id>/index.html`, `../_assets/mermaid.min.js`) works with no
// change. The script does not edit a page; then `tree build` of the CLI writes the knowledge base
// and a breadcrumb in each page. Do not edit the copies by hand: run it again.
//
// The source folder has one folder for each kind:
//
//   <kind>/index-of-kind.html   the index page. Its records name the id of each page.
//   <kind>/<id>/                the built folder of one page. A source with one page can have
//                               the files of the page in <kind>/ itself (the walkthrough).
//   <kind>/_assets/             Mermaid, for a PRD and an ADR
//   <kind>/interview.json       the interview record of the run
//   walkthrough-video/walkthrough/   the narrated run: a newer copy of the walkthrough page,
//                               with video/ (the MP4, the poster, the captions, the timeline)
//   code-quality/quality-history.json   one point for each quality report
//   pr/*.md                     the pull request text and the round comments
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Source folder, to the folder of the kind in a host repo.
const KINDS = {
  'one-pager': 'one-pagers',
  prd: 'prd',
  adr: 'adr',
  walkthrough: 'walkthroughs',
  'code-quality': 'quality',
  'design-review': 'design-reviews',
}

// A newer copy of the page files of a kind, from a later run.
const NEWER_PAGE = { walkthrough: 'walkthrough-video/walkthrough' }

// Not for the site: the source and the answers of a review (the answers are private until the
// close), and the work files of a video.
const NOT_PUBLIC =
  /[\\/](?:review\.json|responses|responses\.json|video[\\/](?:cache|work|samples))$/
const copy = (from, to) =>
  cpSync(from, to, { recursive: true, filter: path => !NOT_PUBLIC.test(path) })

// Source folder of an interview.json, to the name of its skill.
const INTERVIEWS = {
  'one-pager': 'feature-one-pager',
  prd: 'prd',
  adr: 'adr',
  walkthrough: 'walkthrough',
  'code-quality': 'code-quality',
  'design-review': 'design-review',
  'polish-once': 'polish-once',
  'polish-loop': 'polish-loop',
  pr: 'pr',
}

// The knowledge base of the examples (`tree build`). The copy removes the target folder, so the
// script writes these inputs again each time. No claude.ai link: those are private.
const EXAMPLE_CONFIG = {
  // The livery of switchyard, as in the pages of the run.
  livery: { name: 'Switchyard', accent: '#4f46e5' },
  docs: {
    ...Object.fromEntries(
      Object.entries({ ...KINDS, triage: 'triage' }).map(([source, folder]) => [
        { 'code-quality': 'quality' }[source] ?? source,
        `skillsaw/${folder}`,
      ]),
    ),
    tree: 'skillsaw',
  },
}
const EXAMPLE_TREE = {
  title: 'Knowledge base of the examples',
  owner: 'switchyard',
  groups: [
    {
      id: 'coverage',
      title: 'Coverage command',
      summary: 'The plan, the review, the requirements and the first decision.',
    },
    { id: 'fetch', title: 'Fetch, with retries', summary: 'The proof that the example app works.' },
    {
      id: 'quality',
      title: 'Branch feat/design-skill',
      summary: 'Three quality reports: before and after two polish rounds.',
    },
  ],
  place: {
    'one-pager/2026-12-02-coverage-command': { group: 'coverage' },
    'walkthrough/2026-12-02-fetch-with-retries': { group: 'fetch' },
    'quality/2026-12-02-feat-design-skill': { group: 'quality', order: 1 },
    'quality/2026-12-02-feat-design-skill-02': { group: 'quality', order: 2 },
    'quality/2026-12-02-feat-design-skill-03': { group: 'quality', order: 3 },
  },
}

// The files of a page when the source has them in the kind folder, with other files of the run.
const PAGE_FILES = ['index.html', 'steps.json', 'shots', 'ui', 'video']

// The home folder of the person who ran the examples is not for a public page.
const home = text => text.replace(/\/(?:Users|home)\/[^/\s"']+\//g, '~/')

// A live review is a private claude.ai page for the colleagues of its owner. Its link is not
// for a public page: strangers would ask for access.
const LIVE = /https:\/\/claude\.ai\/(?:code\/)?artifact\/[\w-]+/g
const unlink = text =>
  text
    .replace(
      /Published on claude\.ai: https:\/\/claude\.ai\/(?:code\/)?artifact\/[\w-]+\.?/g,
      'Published on claude.ai. The link is private to the reviewers.',
    )
    .replace(LIVE, 'a private claude.ai link')
const scrub = text => unlink(home(text))

// Removes the private links from each page of a copied folder.
function unlinkPages(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) unlinkPages(path)
    else if (entry.name.endsWith('.html')) writeFileSync(path, unlink(readFileSync(path, 'utf8')))
  }
}

function copyKind(from, to, pages = from) {
  mkdirSync(to, { recursive: true })
  const index = readFileSync(join(from, 'index-of-kind.html'), 'utf8')
  writeFileSync(join(to, 'index.html'), unlink(index))
  if (existsSync(join(from, '_assets')))
    cpSync(join(from, '_assets'), join(to, '_assets'), { recursive: true })
  for (const [, id] of index.matchAll(/"href":"([^"/]+)\/index\.html"/g)) {
    if (existsSync(join(from, id))) copy(join(from, id), join(to, id))
    else
      for (const name of PAGE_FILES.filter(n => existsSync(join(pages, n))))
        copy(join(pages, name), join(to, id, name))
  }
  unlinkPages(to)
}

/** Writes the config and the tree.json of the knowledge base of the examples into `dest`. */
export function writeTreeInputs(dest) {
  mkdirSync(join(dest, '.skillsaw'), { recursive: true })
  writeFileSync(join(dest, '.skillsaw/config.json'), `${JSON.stringify(EXAMPLE_CONFIG, null, 2)}\n`)
  mkdirSync(join(dest, 'skillsaw'), { recursive: true })
  writeFileSync(join(dest, 'skillsaw/tree.json'), `${JSON.stringify(EXAMPLE_TREE, null, 2)}\n`)
}

export function copyExamples(src, dest) {
  // The copy removes the target first. Refuse a folder that is not the examples folder.
  if (basename(dest) !== 'examples')
    throw new Error(`the target folder must have the name "examples": ${dest}`)
  rmSync(dest, { recursive: true, force: true })

  for (const [from, kind] of Object.entries(KINDS)) {
    if (!existsSync(join(src, from, 'index-of-kind.html'))) continue
    const newer = NEWER_PAGE[from] && join(src, NEWER_PAGE[from])
    const pages = newer && existsSync(join(newer, 'index.html')) ? newer : join(src, from)
    copyKind(join(src, from), join(dest, 'skillsaw', kind), pages)
  }

  for (const [folder, skill] of Object.entries(INTERVIEWS)) {
    const file = join(src, folder, 'interview.json')
    if (!existsSync(file)) continue
    mkdirSync(join(dest, 'interviews'), { recursive: true })
    writeFileSync(join(dest, 'interviews', `${skill}.json`), scrub(readFileSync(file, 'utf8')))
  }

  writeTreeInputs(dest)

  const history = join(src, 'code-quality/quality-history.json')
  if (existsSync(history)) cpSync(history, join(dest, 'quality-history.json'))

  const pr = join(src, 'pr')
  for (const name of existsSync(pr) ? readdirSync(pr).filter(n => n.endsWith('.md')) : []) {
    mkdirSync(join(dest, 'pr'), { recursive: true })
    writeFileSync(join(dest, 'pr', name), scrub(readFileSync(join(pr, name), 'utf8')))
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const src = process.argv[2] ?? process.env.SKILLSAW_EXAMPLES
  const dest = resolve(process.argv[3] ?? join(root, 'site/examples'))
  if (!src) {
    // The runs are not in this repo. With no source, the committed copy stays.
    console.log('site-examples: no source folder given, site/examples stays as it is')
  } else {
    copyExamples(resolve(src), dest)
    console.log(`site-examples: copied ${src} to ${dest}`)
    // The CLI writes the knowledge base and the breadcrumbs. It needs `pnpm build` first.
    const cli = join(root, 'packages/cli/dist/cli.js')
    // The ceiling stops git at dest, so the CLI takes dest as the repo, not skillsaw itself.
    const env = { ...process.env, GIT_CEILING_DIRECTORIES: dirname(dest) }
    const run = spawnSync(process.execPath, [cli, 'tree', 'build'], {
      cwd: dest,
      env,
      stdio: 'inherit',
    })
    if (run.status !== 0) process.exit(run.status ?? 1)
  }
}
