// The breadcrumb block of a page. `tree build` writes it; each check that compares a page with a
// new build or reads the page as its source removes it first, so a crumb never fails a check.

/** The block, with its markers. A build writes it with no newline before or after it. */
export const CRUMBS = /<!-- skillsaw:crumbs -->[\s\S]*?<!-- \/skillsaw:crumbs -->/

/** The page text with no breadcrumb block: the bytes that the build of the kind writes. */
export function stripCrumbs(text: string): string {
  return text.replace(CRUMBS, '')
}

const STYLE_END = '<!-- /skillsaw:style -->'

/**
 * The page text with `block` as its breadcrumb block: in place of the old block, else right after
 * the `<body>` tag, else right after the style block (a page with no `<body>` tag). The search
 * stops at the script block, so a `<body` string in a script is not a tag. Returns the text as it
 * is when the page has neither.
 */
export function setCrumbs(text: string, block: string): string {
  if (CRUMBS.test(text)) return text.replace(CRUMBS, () => block)
  const styleEnd = text.indexOf(STYLE_END)
  const from = styleEnd === -1 ? 0 : styleEnd + STYLE_END.length
  const scriptAt = text.indexOf('<!-- skillsaw:script -->')
  const head = text.slice(from, scriptAt === -1 ? undefined : scriptAt)
  const body = /<body\b[^>]*>/i.exec(head)
  const at = body ? from + body.index + body[0].length : styleEnd === -1 ? -1 : from
  return at === -1 ? text : text.slice(0, at) + block + text.slice(at)
}
