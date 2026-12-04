// The record of the bundle in `published.tree` of tree.json, and the change list of a publish. The
// record keeps one digest for each page, one for the root files and the names of the assets, so
// `publish tree` can tell which files changed since the last publish and which files to remove.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { UsageError } from '../core/command'
import { CLAUDE_URL, emptyTree, TREE_KEY, type Published } from '../tree/core'
import { buildTree, readRepo, readTree } from '../tree/tree'
import { sha256 } from './assets'
import { BUNDLE_DIR, BUNDLE_MARK, listFiles, planBundle, writePlan, type Plan } from './bundle'
import { ASSET_OWNER, ownerOf, ROOT_OWNER, type ViewerData } from './data'

export interface Digest {
  /** The digest of the files of each page, kind index and of the overview (`tree`), by key. */
  pages: Record<string, string>
  /** The digest of the root files. */
  root: string
  /** The names of the files in `assets/`. */
  assets: string[]
  /** The digest of all the files. */
  hash: string
}

/** The digest of a list of files: one `<path> <sha256>` line for each, in the order of the paths. */
const digest = (files: [string, string | Buffer][]): string =>
  sha256(
    files
      .map(([as, data]) => `${as} ${sha256(data)}`)
      .sort()
      .join('\n'),
  )

/** The digest of each part of a bundle. */
export function digestOf(files: Map<string, string | Buffer>, data: ViewerData): Digest {
  const owner = ownerOf(data)
  const parts = new Map<string, [string, string | Buffer][]>()
  for (const [as, bytes] of files) {
    const o = owner(as)
    parts.set(o, [...(parts.get(o) ?? []), [as, bytes]])
  }
  const pages: Record<string, string> = {}
  for (const [o, list] of [...parts].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    if (o !== ASSET_OWNER && o !== ROOT_OWNER) pages[o] = digest(list)
  return {
    pages,
    root: digest(parts.get(ROOT_OWNER) ?? []),
    assets: (parts.get(ASSET_OWNER) ?? []).map(([as]) => as.slice('assets/'.length)).sort(),
    hash: digest([...files]),
  }
}

export interface BundleFile {
  /** The path of the file in the artifact. */
  as: string
  /** The absolute path of the file on the disk. */
  path: string
  /** True when the file is new or changed since the last publish that tree.json records. */
  changed: boolean
}

export interface BundleResult {
  key: typeof TREE_KEY
  /** The absolute path of the folder of the bundle. */
  dir: string
  pages: number
  /** The size of the files, in bytes. */
  size: number
  mode: string
  /**
   * True when the record has no digest of each page: an old record of the knowledge base page
   * alone, or no record. Publish with the mode `replace`, so no old file stays.
   */
  replace: boolean
  /** The root files first, then the other files in the order of their path. */
  files: BundleFile[]
  /** The files of the last publish that the bundle no longer has. */
  remove: string[]
  warnings: string[]
}

const FIRST = ['index.html', 'index.md', 'llms.txt', 'tree.json']

const byPath = (a: string, b: string) => {
  const [i, j] = [FIRST.indexOf(a), FIRST.indexOf(b)]
  if (i !== j) return (i < 0 ? 9 : i) - (j < 0 ? 9 : j)
  return a < b ? -1 : a > b ? 1 : 0
}

/** The old data of the folder, when the folder has a bundle. */
function oldData(dir: string): ViewerData | undefined {
  const viewer = join(dir, 'index.html')
  const json = join(dir, 'tree.json')
  if (!existsSync(viewer) || !existsSync(json)) return undefined
  if (!readFileSync(viewer, 'utf8').includes(BUNDLE_MARK)) return undefined
  try {
    return JSON.parse(readFileSync(json, 'utf8')) as ViewerData
  } catch {
    return undefined
  }
}

/** The change list of a plan against the record of the last publish. */
export function changesOf(
  plan: Plan,
  record: Published | undefined,
  old: { data?: ViewerData; files: string[]; guess?: (key: string) => string | undefined },
): { changed: Set<string>; remove: string[]; replace: boolean } {
  const now = digestOf(plan.files, plan.data)
  const owner = ownerOf(plan.data)
  if (!record?.pages)
    return { changed: new Set(plan.files.keys()), remove: [], replace: true }
  const assets = new Set(record.assets ?? [])
  const changed = new Set(
    [...plan.files.keys()].filter(as => {
      const o = owner(as)
      if (o === ASSET_OWNER) return !assets.has(as.slice('assets/'.length))
      if (o === ROOT_OWNER) return record.root !== now.root
      return record.pages![o] !== now.pages[o]
    }),
  )
  // The files to remove: each asset of the record and each file of the old folder that the bundle
  // does not have. A path that the artifact does not hold does no harm in the remove list.
  const remove = new Set<string>()
  for (const name of assets) if (!plan.files.has(`assets/${name}`)) remove.add(`assets/${name}`)
  for (const as of old.files) if (!plan.files.has(as)) remove.add(as)
  // A page of the record that the old folder does not have, such as in a new clone: its page file
  // and its Markdown, at the path that its key gives.
  const oldOwner = old.data ? ownerOf(old.data) : undefined
  const shown = new Set(old.files.map(as => oldOwner?.(as)))
  for (const key of Object.keys(record.pages).filter(k => !(k in now.pages) && !shown.has(k))) {
    const at = old.guess?.(key)
    if (at) for (const f of ['index.html', 'index.md']) remove.add(posix.join(posix.dirname(at), f))
  }
  return { changed, remove: [...remove].sort(byPath), replace: false }
}

/**
 * Writes the bundle of the knowledge base, and tells which files changed since the last publish
 * that tree.json records, and which files to remove.
 */
export function writeBundle(
  root: string,
  opts: { assets?: 'cdn' | 'files'; out?: string } = {},
): BundleResult {
  const plan = planBundle(root, opts)
  const repo = readRepo(root)
  const record = readTree(root, repo.dir).published[TREE_KEY]
  const data = oldData(plan.dir)
  const guess = (key: string) => {
    const [kind, folder] = key.split('/')
    const dir = repo.config.docs[kind as keyof typeof repo.config.docs]
    if (!dir || !folder || key === TREE_KEY) return undefined
    const rel = posix.relative(repo.dir, dir.split('\\').join('/'))
    return posix.join(rel, folder === 'index' ? '' : folder, 'index.html')
  }
  const old = { data, files: data ? listFiles(plan.dir) : [], guess }
  const { changed, remove, replace } = changesOf(plan, record, old)
  writePlan(root, plan)
  const files = [...plan.files.keys()].sort(byPath).map(as => ({
    as,
    path: join(plan.dir, ...as.split('/')),
    changed: changed.has(as),
  }))
  const pages = plan.data.groups.reduce(
    (n, g) => n + g.projects.reduce((m, p) => m + p.docs.length, 0),
    0,
  )
  const size = [...plan.files.values()].reduce((n, d) => n + Buffer.byteLength(d), 0)
  return {
    key: TREE_KEY,
    dir: plan.dir,
    pages,
    size,
    mode: plan.mode,
    replace,
    files,
    remove,
    warnings: plan.warnings,
  }
}

/**
 * Writes the record of the bundle in the default folder into `published.tree` of tree.json: the
 * link, the digest of each page, the asset names, the CLI version and the mode. Then it builds the
 * tree again. Returns the number of pages and of assets.
 *
 * @throws UsageError when the URL is not a claude.ai link, or when the folder has no bundle.
 */
export function recordBundle(root: string, url: string): { pages: number; assets: number } {
  if (!CLAUDE_URL.test(url))
    throw new UsageError(`--url "${url}" must be an https://claude.ai/ URL`)
  const repo = readRepo(root)
  const dir = join(root, BUNDLE_DIR)
  const data = oldData(dir)
  if (!data)
    throw new UsageError(`${BUNDLE_DIR} has no bundle: run \`skillsaw publish tree\` first`)
  const files = new Map<string, Buffer>(
    listFiles(dir)
      .filter(as => as !== '.gitignore')
      .map(as => [as, readFileSync(join(dir, ...as.split('/')))]),
  )
  const d = digestOf(files, data)
  const json = join(root, repo.dir, 'tree.json')
  readTree(root, repo.dir)
  const raw = (existsSync(json) ? JSON.parse(readFileSync(json, 'utf8')) : emptyTree()) as Record<
    string,
    unknown
  >
  const record: Published = {
    url,
    hash: d.hash,
    pages: d.pages,
    assets: d.assets,
    root: d.root,
    cli: data.cli,
    mode: data.mode,
  }
  raw.published = { ...(raw.published as object | undefined), [TREE_KEY]: record }
  writeFileSync(json, JSON.stringify(raw, null, 2) + '\n')
  buildTree(root)
  const pages = Object.keys(d.pages).filter(k => k !== TREE_KEY && !k.endsWith('/index')).length
  return { pages, assets: d.assets.length }
}

/**
 * True when the bundle now differs from the record: a page, an asset or a root file changed. A
 * page that is not built makes the bundle stale too: `publish tree` tells what to build.
 */
export function bundleStale(root: string): boolean {
  const repo = readRepo(root)
  const record = readTree(root, repo.dir).published[TREE_KEY]
  if (!record?.pages) return true
  const mode = record.mode === 'files' ? 'files' : 'cdn'
  let plan: Plan
  try {
    plan = planBundle(root, { assets: mode })
  } catch (e) {
    if (e instanceof UsageError) return true
    throw e
  }
  return digestOf(plan.files, plan.data).hash !== record.hash
}
