import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { UsageError } from '../core/command'
import { loadConfig, type Design } from '../core/config'
import { escapeHtml } from '../core/html'

// A mock-up is the chrome of the host app with the design block in its head and one content
// slot. The agent writes only between the content markers; the CLI owns all else.

export const SLOT = '<!-- skillsaw:content -->'
const CONTENT_END = '<!-- /skillsaw:content -->'
const BLOCK = '<!-- skillsaw:design -->'
const BLOCK_END = '<!-- /skillsaw:design -->'
const TODO = '\n<!-- TODO: the screen -->\n'

/** The shell of a mock-up when the config has no chrome. */
const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body>
<main>
${SLOT}
</main>
</body>
</html>
`

/** The text of a file of the design section. A missing file is an error of the user. */
function readRepoFile(root: string, key: string, path: string): string {
  const file = join(root, path)
  if (!existsSync(file)) throw new UsageError(`design.${key}: ${path} does not exist`)
  return readFileSync(file, 'utf8')
}

/** The chrome text. It must have exactly one content slot. */
function readChrome(root: string, path: string): string {
  const text = readRepoFile(root, 'chrome', path)
  if (text.split(SLOT).length !== 2)
    throw new UsageError(`design.chrome: ${path} must contain exactly one ${SLOT}`)
  return text
}

/** Checks that each file of a design section exists, and that the chrome has one slot. */
export function checkDesignFiles(root: string, design: Partial<Design>): void {
  for (const path of design.tokens ?? []) readRepoFile(root, 'tokens', path)
  for (const path of design.rules ?? []) readRepoFile(root, 'rules', path)
  if (design.chrome) readChrome(root, design.chrome)
}

/** The design section of the repo. Throws when the config has none. */
export function loadDesign(root: string): Design {
  const config = loadConfig(root)
  if (!config.raw.design)
    throw new UsageError(
      'the config has no design section: run the configure skill or `skillsaw design set`',
    )
  return config.design
}

/** The text between `start` and `end`, with the markers, or undefined. */
function between(html: string, start: string, end: string): [number, number] | undefined {
  const at = html.indexOf(start)
  const to = at === -1 ? -1 : html.indexOf(end, at + start.length)
  return to === -1 ? undefined : [at, to + end.length]
}

/** The design block: the system, the title, the fonts and the tokens. */
function designBlock(root: string, design: Design, titleHtml: string | undefined): string {
  const lines = [BLOCK, `<meta name="skillsaw:design" content="${escapeHtml(design.system)}">`]
  if (titleHtml !== undefined) lines.push(`<title>${titleHtml}</title>`)
  if (design.fontsUrl) lines.push(`<link rel="stylesheet" href="${escapeHtml(design.fontsUrl)}">`)
  if (design.tokens.length) {
    // `</style` in a token file would close the style element early.
    const css = design.tokens.map(path =>
      readRepoFile(root, 'tokens', path).replace(/<\/style/gi, '<\\/style'),
    )
    lines.push(`<style>\n${css.join('\n')}</style>`)
  }
  return [...lines, BLOCK_END].join('\n')
}

/**
 * Builds a mock-up from the current chrome and tokens. `content` goes between the content
 * markers as it is. `titleHtml` (already escaped) replaces the title of the chrome.
 */
export function buildMockup(
  root: string,
  design: Design,
  content: string,
  titleHtml?: string,
): string {
  const shell = design.chrome ? readChrome(root, design.chrome) : PAGE
  const at = shell.indexOf(SLOT)
  let html = shell.slice(0, at) + SLOT + content + CONTENT_END + shell.slice(at + SLOT.length)
  const headEnd = html.search(/<\/head\s*>/i)
  if (titleHtml !== undefined) {
    const head = html.slice(0, headEnd === -1 ? html.indexOf(SLOT) : headEnd)
    const title = /<title\b[^>]*>[\s\S]*?<\/title\s*>\n?/i.exec(head)
    if (title) html = html.slice(0, title.index) + html.slice(title.index + title[0].length)
  }
  const block = designBlock(root, design, titleHtml)
  const end = html.search(/<\/head\s*>/i)
  if (end !== -1) return `${html.slice(0, end)}${block}\n${html.slice(end)}`
  const open = /<html\b[^>]*>|<!doctype[^>]*>/i.exec(html)
  const cut = open ? open.index + open[0].length : 0
  const sep = open ? '\n' : ''
  return `${html.slice(0, cut)}${sep}<head>\n${block}\n</head>${open ? '' : '\n'}${html.slice(cut)}`
}

/** A new mock-up, with a TODO for the agent in the content slot. */
export function newMockup(root: string, design: Design, title?: string): string {
  return buildMockup(root, design, TODO, title === undefined ? undefined : escapeHtml(title))
}

/** The content of a mock-up and the title of its design block, or undefined: no content markers. */
function parts(html: string): { content: string; titleHtml?: string } | undefined {
  const slot = between(html, SLOT, CONTENT_END)
  if (!slot) return undefined
  const content = html.slice(slot[0] + SLOT.length, slot[1] - CONTENT_END.length)
  const block = between(html, BLOCK, BLOCK_END)
  const title = block && /<title>([\s\S]*?)<\/title>/.exec(html.slice(...block))
  return { content, titleHtml: title ? title[1] : undefined }
}

/** The mock-up rebuilt from the current chrome and tokens, or undefined: no content markers. */
export function refreshMockup(root: string, design: Design, html: string): string | undefined {
  const p = parts(html)
  return p && buildMockup(root, design, p.content, p.titleHtml)
}

export const NOT_MADE = 'no content markers: the file was not made with `design mockup`'

/** The problems of a mock-up. */
export function checkMockup(root: string, design: Design, html: string): string[] {
  const p = parts(html)
  if (!p) return [NOT_MADE]
  const expected = buildMockup(root, design, p.content, p.titleHtml)
  const errors: string[] = []
  const blockOf = (h: string) => {
    const b = between(h, BLOCK, BLOCK_END)
    return b && h.slice(...b)
  }
  const block = blockOf(html)
  if (!block) errors.push('the design block is missing: run `design refresh`')
  else if (block !== blockOf(expected))
    errors.push(
      'the design block is not current with the config (tokens or fonts changed): run `design refresh`',
    )
  const rest = (h: string) => h.replace(blockOf(h) ?? '', '')
  // With no block the rest can differ in the head only, and the missing block says enough.
  if (block && rest(html) !== rest(expected))
    errors.push('the chrome around the content is not the current chrome: run `design refresh`')
  if (p.content.includes('TODO:')) errors.push('the content has a `TODO:`: write the screen')
  return errors
}
