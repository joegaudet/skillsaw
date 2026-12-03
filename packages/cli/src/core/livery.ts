import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import type { Livery } from './config'
import { escapeHtml } from './html'

/**
 * The CSS variables of a livery. `base.css` makes all tints from `--accent` with `color-mix`,
 * so a livery needs one colour only.
 */
export function liveryCss(l: Livery): string {
  const dark = `--accent:${l.accentDark || `color-mix(in oklab, ${l.accent} 62%, #fff)`}`
  return [
    `:root{--accent:${l.accent};--font-sans:${l.fontSans};--font-serif:${l.fontSerif};--font-mono:${l.fontMono}}`,
    `@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${dark}}}`,
    `:root[data-theme="dark"]{${dark}}`,
  ].join('\n')
}

/** Removes the parts of an SVG that can run code: scripts, event attributes and outside references. */
export function safeSvg(svg: string): string {
  return svg
    .replace(/<\?xml[^>]*\?>/gi, '')
    .replace(/<!doctype[^>]*>/gi, '')
    .replace(/<script[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script[^>]*\/>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*("\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '')
    .trim()
}

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

/** The brand mark for the top of a page: the logo and the name, or the name only. */
export function logoMarkup(l: Livery, root: string): string {
  const name = l.name ? `<span class="brand-name">${escapeHtml(l.name)}</span>` : ''
  const file = l.logo ? join(root, l.logo) : ''
  if (!file || !existsSync(file)) return name
  const ext = extname(file).toLowerCase()
  if (ext === '.svg')
    return `<span class="brand-mark">${safeSvg(readFileSync(file, 'utf8'))}</span>${name}`
  const mime = MIME[ext]
  if (!mime) return name
  const data = readFileSync(file).toString('base64')
  return `<span class="brand-mark"><img alt="" src="data:${mime};base64,${data}"></span>${name}`
}

/** A `data:` URI for the favicon: the logo when it is an SVG or image, else a square in the accent. */
export function faviconUri(l: Livery, root: string): string {
  const file = l.logo ? join(root, l.logo) : ''
  if (file && existsSync(file)) {
    const ext = extname(file).toLowerCase()
    if (ext === '.svg') {
      return `data:image/svg+xml;base64,${Buffer.from(safeSvg(readFileSync(file, 'utf8'))).toString('base64')}`
    }
    if (MIME[ext]) return `data:${MIME[ext]};base64,${readFileSync(file).toString('base64')}`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="4" fill="${l.accent}"/></svg>`
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}
