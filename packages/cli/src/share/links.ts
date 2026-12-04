// The links that a reader copies to share a page: the page link in the hash of the knowledge base
// viewer, and the team and public links of each page (`script.sk-share`, written by `tree build`).
// assets/runtime/share.js has a browser copy of `withPart`: keep the two the same.

/** The key of the knowledge base in tree.json. */
const TREE_KEY = 'tree'

/**
 * The page link of a key: `prd/2026-12-04-slug` is `prd-2026-12-04-slug`, a kind index
 * `prd/index` is `prd`, and the knowledge base `tree` is empty. A part adds `--` and its id.
 */
export function pageLink(key: string, part = ''): string {
  const page = key === TREE_KEY ? '' : key.replace(/\/index$/, '').replace('/', '-')
  if (!part) return page
  return page ? `${page}--${part}` : part
}

/**
 * The link to a part of a page. A link with a page link in its hash gets `--` and the part; a link
 * with no hash gets the part as its hash.
 */
export function withPart(url: string, part: string): string {
  if (!part) return url
  const at = url.indexOf('#')
  if (at === -1) return `${url}#${part}`
  return at === url.length - 1 ? `${url}${part}` : `${url}--${part}`
}

/** One link of the Share panel. */
export interface ShareLink {
  /** `team`: a claude.ai link, for the people who can open the artifact. `public`: anyone. */
  kind: 'team' | 'public'
  url: string
}

/** The JSON of `script.sk-share` in a page. */
export interface ShareData {
  key: string
  title: string
  /** `tracker.pagesUrl` with no slash at its end. A reader under it sees the public link first. */
  publicBase?: string
  links: ShareLink[]
}
