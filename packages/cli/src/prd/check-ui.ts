import { type Node } from '../core/html'
import { DIAGRAM_STATES } from './diagrams'
import { linkedFile } from './links'
import { HTTPS, sectionOf, unknownReqErrors } from './check-base'

export function imageErrors(images: Node[], where: string, path: string, root: string): string[] {
  return images.flatMap(img => {
    const src = img.attrs.src ?? ''
    const errors: string[] = []
    if (!(img.attrs.alt ?? '').trim()) errors.push(`${where} has an image without alt text`)
    if (!/^(data:image\/|https:\/\/)/.test(src) && !linkedFile(src, path, root)) {
      errors.push(`${where} image ${src || '(no src)'} does not exist in the repo`)
    }
    return errors
  })
}

export function frameErrors(frames: Node[], where: string, path: string, root: string): string[] {
  return frames.flatMap(frame => {
    const src = frame.attrs.src ?? ''
    const errors: string[] = []
    if (!(frame.attrs.title ?? '').trim()) errors.push(`${where} has an iframe without a title`)
    if (/^([a-z][a-z0-9+.-]*:|\/)/i.test(src)) {
      errors.push(
        `${where} iframe must show a page of this repo through a relative link, not ${src}`,
      )
    } else if (!linkedFile(src, path, root)) {
      errors.push(`${where} mock-up page ${src || '(no src)'} does not exist in the repo`)
    }
    return errors
  })
}

/** An image or a mock-up frame in a screen state or a prior-art card. */
export function checkShot(el: Node, where: string, path: string, root: string): string[] {
  const errors: string[] = []
  const images = el.findAll('img')
  const frames = el.findAll('iframe')
  if (!images.length && !frames.length) {
    errors.push(`${where} needs an image with alt text, or an iframe of a mock-up page in the repo`)
  }
  return [
    ...errors,
    ...imageErrors(images, where, path, root),
    ...frameErrors(frames, where, path, root),
  ]
}

/** What the checks of the `#ui` section read. */
export interface UiCtx {
  kind: string
  reqIds: string[]
  status: string
  path: string
  root: string
}

export const hasScheme = (href: string) =>
  /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')

export function walkthroughErrors(a: Node, noUi: boolean, ctx: UiCtx): string[] {
  const href = (a.attrs.href ?? '').trim()
  if (!href) {
    // A walkthrough has screenshots of the built feature, so only a shipped PRD needs the link.
    return ctx.status === 'shipped' && !noUi
      ? ['the walkthrough link is empty; a shipped PRD links the walkthrough of the built feature']
      : []
  }
  if (hasScheme(href))
    return HTTPS.test(href)
      ? []
      : [`walkthrough link must be an https URL or a relative link, not ${href}`]
  return linkedFile(href, ctx.path, ctx.root)
    ? []
    : [`the walkthrough page ${href} does not exist in the repo`]
}

/** The errors of the screen-state names of one screen. */
export function stateNameErrors(s: Node, sid: string, names: string[], kind: string): string[] {
  const errors = names
    .filter(n => !DIAGRAM_STATES.includes(n))
    .map(n => `${sid} has unknown screen data-state "${n}"`)
  if (!names.includes('proposed')) errors.push(`${sid} needs a proposed screen-state`)
  if (kind === 'greenfield' && names.includes('current')) {
    errors.push(`${sid} has a before (current) state, but greenfield screens are proposed only`)
  }
  if (kind === 'standard' && !names.includes('current') && !('data-new' in s.attrs)) {
    errors.push(`${sid} needs a before (current) state, or data-new if the screen is new`)
  }
  return errors
}

export function screenErrors(s: Node, ctx: UiCtx): string[] {
  const errors: string[] = []
  const sid = s.attrs.id || '(screen without id)'
  if (!s.attrs.id) errors.push('a figure.screen has no id')
  if (!s.attrs['data-title']) errors.push(`${sid} has no data-title`)
  const states = s.findAll('div', 'screen-state')
  errors.push(
    ...stateNameErrors(
      s,
      sid,
      states.map(st => st.attrs['data-state'] ?? ''),
      ctx.kind,
    ),
  )
  if (!(s.attrs['data-where'] ?? '').trim()) {
    errors.push(
      `${sid} needs data-where: where the screen is in the product and how people get to it`,
    )
  }
  for (const st of states)
    errors.push(
      ...checkShot(st, `${sid} ${st.attrs['data-state'] ?? ''} state`, ctx.path, ctx.root),
    )
  return [...errors, ...unknownReqErrors(s, sid, ctx.reqIds)]
}

export function priorErrors(pr: Node, ctx: UiCtx): string[] {
  const errors: string[] = []
  const name =
    pr
      .findAll('h3')
      .map(h => h.text().trim())
      .find(Boolean) ?? ''
  const who = `prior art "${name}"`
  if (!name) errors.push('an article.prior has no product name (h3)')
  if (!pr.findAll('img').length && !pr.findAll('iframe').length) {
    errors.push(
      `${who} needs an example to look at: an image with alt text or an iframe of a mock-up page`,
    )
  } else errors.push(...checkShot(pr, who, ctx.path, ctx.root))
  if (!['competitor', 'standard'].includes(pr.attrs['data-kind'] ?? '')) {
    errors.push(
      `${who} needs data-kind competitor or standard: cite a product or a known UX standard`,
    )
  }
  if (!pr.findAll('a', 'source').some(a => /^https?:\/\//.test(a.attrs.href ?? ''))) {
    errors.push(
      `${who} needs a source: <a class="source" href="https://…"> to the thing that it describes`,
    )
  }
  return errors
}

/** Screens as images or mock-up pages, a walkthrough link, and prior art with a source. */
export function checkUi(doc: Node, ctx: UiCtx): string[] {
  const sec = sectionOf(doc, 'ui')
  if (!sec) return []
  const errors: string[] = []
  const screens = sec.findAll('figure', 'screen')
  const noUi = sec.findAll(undefined, 'no-ui').length > 0
  if (!screens.length && !noUi) {
    errors.push(
      '#ui has no screens; add a figure.screen, or a <p class="no-ui"> that says why no screen changes',
    )
  }
  const walkthroughs = sec.findAll('a', 'walkthrough')
  if (!walkthroughs.length && !noUi)
    errors.push('#ui needs a walkthrough link (<a class="walkthrough">)')
  for (const a of walkthroughs) errors.push(...walkthroughErrors(a, noUi, ctx))
  for (const s of screens) errors.push(...screenErrors(s, ctx))
  const priors = sec.findAll('article', 'prior')
  if (!priors.length) errors.push('#ui needs prior art: at least one article.prior')
  for (const pr of priors) errors.push(...priorErrors(pr, ctx))
  return errors
}
