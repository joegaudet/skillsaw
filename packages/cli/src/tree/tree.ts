// The files of the knowledge base: `tree.json` (groups, places and published links, written by the
// agent), `index.html` (output only) and the breadcrumb block of each page and kind index.
// `updateIndex` calls `refreshTree`, so each `new` and `build` of a kind updates them.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, posix, relative, resolve } from 'node:path'
import { UsageError } from '../core/command'
import { loadConfig, type Config } from '../core/config'
import { setCrumbs } from '../core/crumbs'
import { escapeHtml, parse, type Node } from '../core/html'
import { docRow } from '../core/index-page'
import { KINDS, type Kind } from '../core/kinds'
import { assetDir } from '../core/paths'
import { buildText, inlineJson } from '../core/runtime'
import { pageUrl } from '../core/tracker'
import type { ShareData } from '../share/links'
import { factsOf } from './facts'
import {
  CLAUDE_URL,
  emptyTree,
  layout,
  OLD_STATES,
  projectName,
  RANK,
  publishOrder,
  TREE_KEY,
  treeErrors,
  whatsNew,
  type Change,
  type GroupNodes,
  type Page,
  type TreeFile,
  type TreeNode,
} from './core'

const TREE_FILE = 'tree.json'
/** The mark of a knowledge base page. The build never writes over an index.html with no mark. */
const MARK = '<meta name="skillsaw:tree" content="1">'
const HTTP = /^https?:\/\/[^\s"'<>]+$/
const SCHEME = /^[a-z][a-z0-9+.-]*:/i
const DATE = /^\d{4}-\d{2}-\d{2}$/

const flat = (text: string) => text.split(/\s+/).filter(Boolean).join(' ')
const esc = (v: unknown) => escapeHtml(String(v ?? ''))
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** A repo path with forward slashes. */
const repoPath = (root: string, path: string) => relative(root, path).split('\\').join('/')

/** The pages of the repo and the files that the tree reads and writes. */
export interface Repo {
  root: string
  config: Config
  /** The folder of the knowledge base, relative to the root. */
  dir: string
  pages: Page[]
  /** The repo path of each page and kind index, by key. A kind index has the key `<kind>/index`. */
  files: Map<string, string>
}

export const kbPath = (dir: string) => posix.join(dir, 'index.html')

/** The changelog rows of a page, in the order of the page. */
function changesOf(doc: Node): Change[] {
  return (doc.byId('changelog')?.findAll('tr') ?? [])
    .map(tr => tr.findAll('td').map(td => flat(td.text())))
    .filter(c => c.length >= 3)
    .map(c => ({ date: c[0]!, author: c[1]!, change: c[2]! }))
}

/** The key of the page that a relative link in the page at `from` opens, or undefined. */
export function linkedKey(
  from: string,
  href: string,
  byPath: Map<string, string>,
): string | undefined {
  if (SCHEME.test(href) || href.startsWith('/')) return undefined
  const path = href.split('#')[0]!.split('?')[0]!
  if (!path) return undefined
  let to = posix.normalize(posix.join(posix.dirname(from), path))
  if (to.endsWith('/')) to += 'index.html'
  else if (!to.endsWith('.html')) to += '/index.html'
  return byPath.get(to)
}

/** Reads each page of each kind. A file that is not a skillsaw page is left out. */
export function readRepo(root: string): Repo {
  const config = loadConfig(root)
  const files = new Map<string, string>()
  const read: { key: string; kind: Kind; path: string; doc: Node }[] = []
  for (const kind of Object.keys(KINDS) as Kind[]) {
    const dir = join(root, config.docs[kind])
    if (!existsSync(dir)) continue
    if (existsSync(join(dir, 'index.html')))
      files.set(`${kind}/index`, repoPath(root, join(dir, 'index.html')))
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const file = join(dir, entry.name, 'index.html')
      if (!entry.isDirectory() || !existsSync(file)) continue
      const key = `${kind}/${entry.name}`
      read.push({ key, kind, path: repoPath(root, file), doc: parse(readFileSync(file, 'utf8')) })
    }
  }
  const pages: Page[] = []
  const byPath = new Map(read.map(r => [r.path, r.key]))
  for (const r of read) {
    let row
    try {
      row = docRow(r.path, r.key, r.doc)
    } catch (e) {
      if (!(e instanceof UsageError)) throw e
      continue
    }
    files.set(r.key, r.path)
    const cells = r.doc.findAll('dd').filter(dd => dd.attrs['data-meta'])
    const cell = (name: string) => cells.find(dd => dd.attrs['data-meta'] === name)
    const date = flat(cell('created')?.text() ?? cell('date')?.text() ?? '')
    const cites = cells
      .filter(dd => dd.attrs['data-meta'] !== 'status')
      .flatMap(dd => dd.findAll('a').map(a => linkedKey(r.path, a.attrs.href ?? '', byPath)))
      .filter((k): k is string => !!k && k !== r.key)
    pages.push({
      key: r.key,
      kind: r.kind,
      title: row.title,
      status: row.status,
      state: row.state,
      owner: row.author,
      summary: row.summary,
      date: DATE.test(date) ? date : '',
      changes: changesOf(r.doc),
      cites,
      replacedBy: cell('status')?.findAll('a')[0]?.attrs.href,
      project: projectOf(cells),
      facts: factsOf(r.kind, r.doc),
    })
  }
  return { root, config, dir: config.tree, pages, files }
}

/** The first http(s) link of the tracker project cell of a header, when there is one. */
function projectOf(cells: Node[]): Page['project'] {
  const dd = cells.find(
    c => c.attrs['data-meta'] === 'tracker' && c.attrs['data-tracker'] === 'project',
  )
  const a = dd?.findAll('a').find(x => HTTP.test(x.attrs.href ?? ''))
  return a ? { title: flat(a.text()) || a.attrs.href!, url: a.attrs.href! } : undefined
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** Reads tree.json, or gives the empty tree when the file is absent. */
export function readTree(root: string, dir: string): TreeFile {
  const file = join(root, dir, TREE_FILE)
  if (!existsSync(file)) return emptyTree()
  let value: unknown
  try {
    value = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    throw new UsageError(`${posix.join(dir, TREE_FILE)} is not valid JSON: ${(e as Error).message}`)
  }
  const fail = (why: string) => new UsageError(`${posix.join(dir, TREE_FILE)}: ${why}`)
  if (!isObject(value)) throw fail('must be a JSON object')
  const t = { ...emptyTree(), ...value } as TreeFile
  if (typeof t.title !== 'string' || typeof t.owner !== 'string')
    throw fail('title and owner must be strings')
  if (
    !Array.isArray(t.groups) ||
    !t.groups.every(g => isObject(g) && typeof g.id === 'string' && typeof g.title === 'string')
  )
    throw fail('groups must be a list of { id, title }')
  if (!isObject(t.place) || !Object.values(t.place).every(isObject))
    throw fail('place must be an object of { group, parent, order }')
  if (!isObject(t.published) || !Object.values(t.published).every(isObject))
    throw fail('published must be an object of { url, hash }')
  if (
    t.up !== undefined &&
    !(isObject(t.up) && typeof t.up.title === 'string' && typeof t.up.url === 'string')
  )
    throw fail('up must be { title, url }')
  const b = t.bundle
  if (
    b !== undefined &&
    !(
      isObject(b) &&
      (b.assets === undefined || b.assets === 'cdn' || b.assets === 'files') &&
      (b.exclude === undefined ||
        (Array.isArray(b.exclude) && b.exclude.every(k => typeof k === 'string')))
    )
  )
    throw fail('bundle must be { assets: "cdn" | "files", exclude: [page keys] }')
  return t
}

// ---- links ----

/** A link for an http(s) or a relative URL. Any other URL shows as code text, so it cannot run. */
function link(href: string | undefined, label: string): string {
  if (href && (HTTP.test(href) || (!SCHEME.test(href) && !href.startsWith('//'))))
    return `<a href="${esc(href)}">${esc(label)}</a>`
  return href ? `${esc(label)} <code>${esc(href)}</code>` : esc(label)
}

/**
 * The URL of a page, of a kind index or of the knowledge base (`tree`), for a link in the file
 * `from`: the published claude.ai link, else a URL under `tracker.pagesUrl`, else a relative path.
 * Never the GitHub blob URL of `tracker url`: it shows the HTML source, not the page.
 */
export function hrefOf(
  repo: Repo,
  tree: TreeFile,
  key: string,
  from: string,
  local = false,
): string {
  const target = key === TREE_KEY ? kbPath(repo.dir) : repo.files.get(key)!
  // The bundle of the knowledge base has each page in it: a relative link opens it in the viewer.
  if (local) return posix.relative(posix.dirname(from), target)
  const published = tree.published[key]?.url
  if (published && HTTP.test(published)) return published
  const pagesUrl = (repo.config.raw.tracker as Record<string, unknown> | undefined)?.pagesUrl
  if (typeof pagesUrl === 'string' && HTTP.test(pagesUrl))
    return pageUrl(repo.root, target, pagesUrl)
  return posix.relative(posix.dirname(from), target)
}

const groupAnchor = (id: string) => `group-${id || 'not-placed'}`

/** `tracker.pagesUrl` with no slash at its end, when it is an http(s) URL. */
function publicBase(repo: Repo): string | undefined {
  const pagesUrl = (repo.config.raw.tracker as Record<string, unknown> | undefined)?.pagesUrl
  return typeof pagesUrl === 'string' && HTTP.test(pagesUrl)
    ? pagesUrl.replace(/\/+$/, '')
    : undefined
}

/**
 * The share links of a page, a kind index or the knowledge base: its URL under `tracker.pagesUrl`
 * (public). The Share button of the page reads them. The own claude.ai link of a page is not in
 * them: a publish must not change the page that it published. On claude.ai, the Share panel points
 * to Copy link of the claude.ai menu, and the knowledge base viewer gives its team link.
 */
export function shareData(repo: Repo, tree: TreeFile, key: string): ShareData {
  const kind = key.endsWith('/index') ? (key.slice(0, -'/index'.length) as Kind) : undefined
  const title =
    key === TREE_KEY
      ? tree.title
      : kind && KINDS[kind]
        ? KINDS[kind].title
        : (repo.pages.find(p => p.key === key)?.title ?? key)
  const base = publicBase(repo)
  const links: ShareData['links'] = []
  const target = key === TREE_KEY ? kbPath(repo.dir) : repo.files.get(key)
  if (base && target) links.push({ kind: 'public', url: pageUrl(repo.root, target, base) })
  return { key, title, ...(base ? { publicBase: base } : {}), links }
}

// ---- the breadcrumbs ----

const CRUMB_CSS =
  '.sk-crumbs{max-width:1180px;margin:0 auto;padding:12px max(16px,env(safe-area-inset-left,0px)) 0;font-size:13px;color:var(--muted)}' +
  '.sk-crumbs ol{display:flex;flex-wrap:wrap;gap:4px;list-style:none;margin:0;padding:0}' +
  '.sk-crumbs li+li::before{content:"\\203A";margin-right:4px;color:var(--muted)}' +
  '.sk-crumbs a{color:var(--accent);text-decoration:none}.sk-crumbs a:hover{text-decoration:underline}' +
  '.sk-crumbs [aria-current]{color:var(--muted)}'

/** The tree of the frame for one page: the runtime draws it as the side column (`nav.toc`). */
interface Nav {
  /** The key of this page, `tree` for the knowledge base, or `<kind>/index`. */
  here: string
  /** The knowledge base, relative to this page. */
  kb: string
  groups: {
    title: string
    projects: {
      title: string
      href: string
      docs: { key: string; label: string; title: string; href: string }[]
    }[]
  }[]
}

function navData(repo: Repo, tree: TreeFile, groups: GroupNodes[], from: string, key: string): Nav {
  const kb = hrefOf(repo, tree, TREE_KEY, from)
  const onKb = key === TREE_KEY
  return {
    here: key,
    kb: onKb ? '#' : kb,
    groups: groups.map(g => ({
      title: g.title,
      projects: g.nodes.map(n => ({
        title: n.page.title,
        href: `${onKb ? '' : kb}#${paneId(n.key)}`,
        docs: flatten(n).map(d => ({
          key: d.key,
          label: KINDS[d.page.kind as Kind]?.label ?? d.page.kind,
          title: d.page.title,
          // The own entry links to the page itself, so its publish does not change it again.
          href: d.key === key ? '#' : hrefOf(repo, tree, d.key, from),
        })),
      })),
    })),
  }
}

function crumbBlock(items: string[], nav?: Nav, share?: ShareData): string {
  const data =
    (nav ? `<script type="application/json" class="sk-nav">${inlineJson(nav)}</script>` : '') +
    (share ? `<script type="application/json" class="sk-share">${inlineJson(share)}</script>` : '')
  return (
    '<!-- skillsaw:crumbs --><nav class="sk-crumbs" aria-label="Breadcrumb"><ol>' +
    items.map(i => `<li>${i}</li>`).join('') +
    `</ol></nav><style>${CRUMB_CSS}</style>${data}<!-- /skillsaw:crumbs -->`
  )
}

const here = (title: string) => `<span aria-current="page">${esc(title)}</span>`

/** Writes the file only when its text changes. Returns true when it wrote. */
function writeIfChanged(file: string, text: string): boolean {
  if (existsSync(file) && readFileSync(file, 'utf8') === text) return false
  writeFileSync(file, text)
  return true
}

function writeCrumbs(repo: Repo, tree: TreeFile, groups: GroupNodes[]): void {
  const top = tree.up ? [link(tree.up.url, tree.up.title)] : []
  // With a livery name, the wordmark of the top bar links the knowledge base, so no crumb does.
  const named = Boolean(repo.config.livery.name)
  const kb = (from: string) =>
    named ? [] : [link(hrefOf(repo, tree, TREE_KEY, from), 'Knowledge base')]
  // A page with the title of a page above it shows its kind, so a crumb never repeats.
  const label = (n: TreeNode, up: TreeNode[]) =>
    up.some(a => a.page.title === n.page.title)
      ? (KINDS[n.page.kind as Kind]?.label ?? n.page.title)
      : n.page.title
  const walk = (g: GroupNodes, nodes: TreeNode[], up: TreeNode[]) => {
    for (const n of nodes) {
      const from = repo.files.get(n.key)!
      const group = link(`${hrefOf(repo, tree, TREE_KEY, from)}#${groupAnchor(g.id)}`, g.title)
      const ancestors = up.map((a, i) =>
        link(hrefOf(repo, tree, a.key, from), label(a, up.slice(0, i))),
      )
      const file = join(repo.root, from)
      writeIfChanged(
        file,
        setCrumbs(
          readFileSync(file, 'utf8'),
          crumbBlock(
            [...top, ...kb(from), group, ...ancestors, here(label(n, up))],
            navData(repo, tree, groups, from, n.key),
            shareData(repo, tree, n.key),
          ),
        ),
      )
      walk(g, n.children, [...up, n])
    }
  }
  for (const g of groups) walk(g, g.nodes, [])
  for (const kind of Object.keys(KINDS) as Kind[]) {
    const from = repo.files.get(`${kind}/index`)
    if (!from) continue
    const file = join(repo.root, from)
    writeIfChanged(
      file,
      setCrumbs(
        readFileSync(file, 'utf8'),
        crumbBlock(
          [...top, ...kb(from), here(KINDS[kind].title)],
          navData(repo, tree, groups, from, `${kind}/index`),
          shareData(repo, tree, `${kind}/index`),
        ),
      ),
    )
  }
}

// ---- the knowledge base page ----

const asset = (name: string) => readFileSync(assetDir('tree', name), 'utf8')

/** The id of the pane of a project: `p-` and its key, with each `/` as `-`. */
const paneId = (key: string) => `p-${key.replace(/[^A-Za-z0-9-]+/g, '-')}`

/** The kinds that each project pane always shows, with "None yet" when it has no page of the kind. */
const CORE_KINDS: Kind[] = ['one-pager', 'prd', 'adr', 'walkthrough']

/** The node and each node below it, in tree order. */
const flatten = (n: TreeNode): TreeNode[] => [n, ...n.children.flatMap(flatten)]

const kindOrder = (Object.keys(KINDS) as Kind[]).sort(
  (a, b) => (RANK[a] ?? 99) - (RANK[b] ?? 99) || CORE_KINDS.indexOf(b) - CORE_KINDS.indexOf(a),
)

const lastChange = (p: Page) =>
  p.changes
    .map(c => c.date)
    .filter(d => DATE.test(d))
    .sort()
    .at(-1)

/** The right column: one pane for each project, with its documents in one row for each kind. */
function paneHtml(
  repo: Repo,
  tree: TreeFile,
  g: GroupNodes,
  n: TreeNode,
  from: string,
  local: boolean,
): string {
  const p = n.page
  const docs = flatten(n)
  const byPath = new Map([...repo.files].map(([k, v]) => [v, k]))
  const title = (key: string) => repo.pages.find(x => x.key === key)?.title ?? key
  const tags = [
    `<span class="tag">${esc(p.status)}</span>`,
    p.owner && `<span>${esc(p.owner)}</span>`,
    p.project && `<span>${link(p.project.url, projectName(p.project))}</span>`,
    lastChange(p) && `<span>Changed ${esc(lastChange(p))}</span>`,
  ].filter(Boolean)
  const rows = kindOrder
    .map(kind => {
      const of = docs.filter(d => d.page.kind === kind)
      if (!of.length && !CORE_KINDS.includes(kind)) return ''
      const items = of.map(d => {
        const q = d.page
        const old = OLD_STATES.includes(q.state)
        const by =
          old && q.replacedBy ? linkedKey(repo.files.get(q.key)!, q.replacedBy, byPath) : undefined
        const replaced =
          old && q.replacedBy
            ? ` Replaced by ${by ? link(hrefOf(repo, tree, by, from, local), title(by)) : link(q.replacedBy, q.replacedBy)}.`
            : ''
        // The lead of a page often repeats the lead of its project: show it only when it differs.
        const lead = q.summary && q.summary !== p.summary ? q.summary : ''
        const facts = [q.facts, lastChange(q) && `changed ${lastChange(q)}`]
          .filter(Boolean)
          .join(' · ')
        const sub = [lead, facts && `${facts[0]!.toUpperCase()}${facts.slice(1)}.`]
          .filter(Boolean)
          .join(' ')
        return `<li${old ? ' data-old' : ''}>${link(hrefOf(repo, tree, q.key, from, local), q.title)} <span class="tag">${esc(q.status)}</span>${sub || replaced ? `<p>${esc(sub)}${replaced}</p>` : ''}</li>`
      })
      const body = items.length ? `<ul>${items.join('')}</ul>` : '<p class="kb-none">None yet</p>'
      return `<div class="kb-row" data-kind="${esc(kind)}"><h3>${esc(KINDS[kind].title)}</h3>${body}</div>`
    })
    .filter(Boolean)
    .join('\n')
  const id = paneId(n.key)
  return `<section class="kb-pane" id="${esc(id)}" aria-labelledby="${esc(id)}-h">
<p class="kb-path">${esc(g.title)}</p>
<h2 id="${esc(id)}-h">${esc(p.title)}</h2>
<p class="kb-tags">${tags.join('')}</p>${p.summary ? `\n<p class="kb-lead">${esc(p.summary)}</p>` : ''}
${rows}
</section>`
}

/**
 * The text of the knowledge base page. It writes nothing. `local`: each link to a page is relative,
 * for the bundle, which has each page in it.
 */
function renderKb(repo: Repo, tree: TreeFile, groups: GroupNodes[], local = false): string {
  const from = kbPath(repo.dir)
  const feed = whatsNew(repo.pages)
  const title = (key: string) => repo.pages.find(p => p.key === key)?.title ?? key
  const values: Record<string, string> = {
    MARK,
    TITLE: esc(tree.title),
    LEAD: esc(`${plural(repo.pages.length, 'page')} in ${plural(groups.length, 'group')}.`),
    OWNER: esc(tree.owner),
    PANES: groups
      .flatMap(g => g.nodes.map(n => paneHtml(repo, tree, g, n, from, local)))
      .join('\n'),
    FEED: feed
      .map(
        r =>
          `<tr><td>${esc(r.date)}</td><td>${link(hrefOf(repo, tree, r.key, from, local), title(r.key))}</td><td>${esc(r.author)}</td><td>${esc(r.change)}</td></tr>`,
      )
      .join('\n'),
    CHANGED: esc(feed[0]?.date ?? ''),
    COUNT: esc(plural(repo.pages.length, 'page')),
  }
  // One pass with a callback: a value that has `__X__` in it is not filled again.
  const text = asset('template.html').replace(/__([A-Z]+)__/g, (all, k: string) => values[k] ?? all)
  const page = buildText(text, {
    root: repo.root,
    css: [asset('tree.css')],
    js: [asset('tree.js')],
  })
  const top = tree.up ? [link(tree.up.url, tree.up.title)] : []
  return setCrumbs(
    page,
    crumbBlock(
      [...top, ...(repo.config.livery.name ? [] : [here(tree.title)])],
      navData(repo, tree, groups, from, TREE_KEY),
      shareData(repo, tree, TREE_KEY),
    ),
  )
}

/**
 * The knowledge base page of the bundle: the overview of the viewer. It has no page of `exclude`,
 * and each link to a page is relative. The crumbs block stays: the bundle removes it.
 */
export function overviewText(repo: Repo, tree: TreeFile, exclude: Set<string>): string {
  const pages = repo.pages.filter(p => !exclude.has(p.key))
  const files = new Map([...repo.files].filter(([k]) => !exclude.has(k)))
  const shown: Repo = { ...repo, pages, files }
  return renderKb(shown, tree, layout(pages, tree).groups, true)
}

/** The groups of the tree, with the pages that `exclude` does not name. */
export function treeGroups(repo: Repo, tree: TreeFile, exclude: Set<string>): GroupNodes[] {
  return layout(
    repo.pages.filter(p => !exclude.has(p.key)),
    tree,
  ).groups
}

// ---- the actions ----

export interface Built {
  /** The knowledge base page, relative to the root. */
  path: string
  pages: number
  groups: number
}

/**
 * Writes the knowledge base page, tree.json when it is absent, and the breadcrumbs of each page
 * and kind index. A file that does not change is not written. In a repo with no pages it writes
 * nothing and returns undefined.
 *
 * @throws UsageError when the index.html of the tree folder is not a knowledge base page.
 */
export function buildTree(root: string): Built | undefined {
  const repo = readRepo(root)
  if (!repo.pages.length) return undefined
  const kb = join(root, kbPath(repo.dir))
  if (existsSync(kb) && !readFileSync(kb, 'utf8').includes(MARK))
    throw new UsageError(
      `${kbPath(repo.dir)} is not a knowledge base page of skillsaw; set a different folder with \`docs set --tree DIR\``,
    )
  const json = join(root, repo.dir, TREE_FILE)
  const tree = readTree(root, repo.dir)
  if (!existsSync(json)) writeFileSync(json, JSON.stringify(tree, null, 2) + '\n')
  const { groups } = layout(repo.pages, tree)
  writeIfChanged(kb, renderKb(repo, tree, groups))
  writeCrumbs(repo, tree, groups)
  return { path: kbPath(repo.dir), pages: repo.pages.length, groups: groups.length }
}

let building = false

/**
 * Builds the tree after an index. An error does not stop the command that wrote the page: it
 * prints one warning line. A build in a build does nothing.
 */
export function refreshTree(root: string): void {
  if (building) return
  building = true
  try {
    buildTree(root)
  } catch (e) {
    console.error(`warning: tree build: ${(e as Error).message}`)
  } finally {
    building = false
  }
}

/** The tree as indented lines: each group as a heading, then `<key>  <status>  <title>`. */
export function showTree(root: string): string[] {
  const repo = readRepo(root)
  const out: string[] = []
  const walk = (nodes: TreeNode[], depth: number) => {
    for (const n of nodes) {
      out.push(`${'  '.repeat(depth)}${n.key}  ${n.page.state}  ${n.page.title}`)
      walk(n.children, depth + 1)
    }
  }
  for (const g of layout(repo.pages, readTree(root, repo.dir)).groups) {
    out.push(g.title)
    walk(g.nodes, 1)
  }
  return out
}

/** The path of tree.json and its problems. */
export function checkTree(root: string, strict: boolean): { path: string; errors: string[] } {
  const repo = readRepo(root)
  return {
    path: posix.join(repo.dir, TREE_FILE),
    errors: treeErrors(repo.pages, readTree(root, repo.dir), strict),
  }
}

const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex')

/**
 * The pages, kind indexes and the knowledge base whose file differs from the published copy, or
 * that have no published link: as [key, path], parents before children, the knowledge base last.
 */
export function stalePages(
  root: string,
  bundleStale?: (root: string) => boolean,
): [string, string][] {
  const repo = readRepo(root)
  const tree = readTree(root, repo.dir)
  const indexes = (Object.keys(KINDS) as Kind[])
    .map(k => `${k}/index`)
    .filter(k => repo.files.has(k))
  const order = publishOrder(repo.pages, tree)
  const keys = [...order.slice(0, -1), ...indexes, TREE_KEY]
  // With a record of the bundle, the bundle has each page: a page with no own link is not stale.
  const bundled = !!tree.published[TREE_KEY]?.pages
  return keys
    .map((key): [string, string] => [
      key,
      key === TREE_KEY ? kbPath(repo.dir) : repo.files.get(key)!,
    ])
    .filter(([key, path]) => {
      const file = join(root, path)
      if (!existsSync(file)) return false
      if (bundled && key !== TREE_KEY && !tree.published[key]) return false
      // A record of the bundle: tree is stale when a file of the bundle changed.
      if (key === TREE_KEY && bundled && bundleStale) return bundleStale(root)
      return tree.published[key]?.hash !== sha256(file)
    })
}

/** The key of a key, a page folder or a page file. */
export function keyOf(repo: Repo, target: string): string {
  if (target === TREE_KEY || repo.files.has(target)) return target
  const full = resolve(repo.root, target)
  const file = existsSync(full) && statSync(full).isDirectory() ? join(full, 'index.html') : full
  const path = repoPath(repo.root, file)
  if (path === kbPath(repo.dir)) return TREE_KEY
  for (const [key, p] of repo.files) if (p === path) return key
  throw new UsageError(
    `${target} is not a page of the tree: give a key, such as prd/2026-12-02-slug, a folder or an index.html`,
  )
}

/**
 * Writes the claude.ai link and the sha256 of the file now into `published` of tree.json, then
 * builds the tree again. The other keys of tree.json stay as they are. Returns the key.
 */
export function publishRecord(root: string, target: string, url: string): string {
  if (!CLAUDE_URL.test(url))
    throw new UsageError(`--url "${url}" must be an https://claude.ai/ URL`)
  const repo = readRepo(root)
  const key = keyOf(repo, target)
  const file = join(root, key === TREE_KEY ? kbPath(repo.dir) : repo.files.get(key)!)
  if (!existsSync(file))
    throw new UsageError(`${repoPath(root, file)} is not there; run \`tree build\``)
  const json = join(root, repo.dir, TREE_FILE)
  readTree(root, repo.dir)
  const raw = (existsSync(json) ? JSON.parse(readFileSync(json, 'utf8')) : emptyTree()) as Record<
    string,
    unknown
  >
  raw.published = { ...(raw.published as object | undefined), [key]: { url, hash: sha256(file) } }
  writeFileSync(json, JSON.stringify(raw, null, 2) + '\n')
  buildTree(root)
  return key
}
