import { type Node } from '../core/html'
import {
  diagramBodies,
  diagramDiff,
  diagramElements,
  firstKeyword,
  mermaidSources,
  readDetails,
} from './diagrams'
import {
  API_KINDS,
  CHANGE_KINDS,
  hasText,
  HTTP_METHODS,
  sectionOf,
  unknownReqErrors,
  words,
} from './check-base'

export function modelErrors(model: Node | undefined): string[] {
  if (!model) return ['#data-api needs a div.data-model subsection (h3#data-model)']
  if (!model.findAll('figure', 'uml').length && !model.findAll('p', 'no-change').length) {
    return [
      'div.data-model needs a diagram, or p.no-change that says why the data model does not change',
    ]
  }
  return []
}

/** The errors of a class diagram that lists no members for a class. */
export function classMemberErrors(fid: string, sources: Map<string, string>): string[] {
  return [...sources].flatMap(([state, code]) => {
    const { names, bodies } = diagramBodies('classDiagram', code)
    return [...names]
      .filter(n => !bodies.get(n))
      .sort()
      .map(
        name =>
          `${fid} (${state}) class ${name} shows no members or methods; list the ones that matter`,
      )
  })
}

export type Details = Record<string, unknown>

/** The errors of a new or changed element of a diagram that has no `why` in its details. */
export function whyErrors(
  fid: string,
  kw: string,
  sources: Map<string, string>,
  details: Details,
): string[] {
  const one = [...sources.values()][0] ?? ''
  const entry = (k: string) => details[k] as Record<string, unknown> | null | undefined
  let need: string[]
  if (sources.has('current') && sources.has('proposed')) {
    const diff = diagramDiff(kw, sources.get('current')!, sources.get('proposed')!)
    need = [...diff.added, ...diff.changed]
  } else {
    need = [...(diagramElements(one) ?? [])]
      .filter(k => !(typeof entry(k) === 'object' && entry(k)?.existing))
      .sort()
  }
  return need
    .filter(key => {
      const why = typeof entry(key) === 'object' ? entry(key)?.why : undefined
      return !(typeof why === 'string' && why.trim())
    })
    .map(
      key =>
        `${fid} ${key} is new or changed: its uml-details needs a why (why it must exist or change)`,
    )
}

/** The errors of one UML figure, and its layer when it is a class diagram. */
export function umlErrors(fig: Node): { errors: string[]; layer?: string } {
  const fid = fig.attrs.id ?? '(figure)'
  const sources = new Map(
    mermaidSources(fig).map(sc => [sc.attrs['data-state'] ?? 'current', sc.text()]),
  )
  const { details } = readDetails(fig) // checkDiagrams reports bad JSON
  const kw = firstKeyword([...sources.values()][0] ?? '')
  if (kw !== 'erDiagram' && kw !== 'classDiagram') return { errors: [] }
  const classes = kw === 'classDiagram'
  return {
    errors: [
      ...(classes ? classMemberErrors(fid, sources) : []),
      ...whyErrors(fid, kw, sources, details),
    ],
    ...(classes ? { layer: fig.attrs['data-layer'] ?? '' } : {}),
  }
}

/** The method and the route of an HTTP endpoint. */
function httpErrors(eid: string, part: (tag: string, cls: string) => string): string[] {
  const errors: string[] = []
  if (!HTTP_METHODS.includes(part('span', 'method'))) {
    errors.push(`${eid}: summary needs span.method, one of ${HTTP_METHODS.join(' ')}`)
  }
  if (!part('code', 'route').startsWith('/'))
    errors.push(`${eid}: summary needs code.route with the path, which starts with /`)
  return errors
}

export function summaryErrors(ep: Node, eid: string): string[] {
  const errors: string[] = []
  const summary = ep.findAll('summary')[0]
  const part = (tag: string, cls: string) =>
    (summary?.findAll(tag, cls) ?? []).map(n => n.text().trim()).join(' ')
  const kind = ep.attrs['data-kind'] ?? 'http'
  if (!API_KINDS.includes(kind)) {
    errors.push(`${eid}: data-kind must be one of ${API_KINDS.join(', ')} (no data-kind: http)`)
  } else if (kind !== 'http') {
    // A function or a command has no method and no route: its signature names it.
    if (!part('code', 'signature'))
      errors.push(`${eid}: the summary of a ${kind} needs code.signature, how a caller writes it`)
  } else errors.push(...httpErrors(eid, part))
  if (!part('span', 'purpose'))
    errors.push(`${eid}: summary needs span.purpose, what it does in a few words`)
  return errors
}

/** The request and response examples of an endpoint, and the marks of a change. */
export function exampleErrors(ep: Node, eid: string, change: string): string[] {
  const errors: string[] = []
  if (change === 'added' || change === 'changed') {
    for (const k of ['request', 'response'])
      if (!hasText(ep.findAll('pre', k))) errors.push(`${eid}: needs a pre.${k} example`)
  }
  if (change === 'changed' && !ep.findAll('ins').length && !ep.findAll('del').length) {
    errors.push(`${eid} is changed: mark the change in the request or response with ins and del`)
  }
  return errors
}

export function endpointErrors(ep: Node, reqIds: string[]): string[] {
  const errors: string[] = []
  const eid = ep.attrs.id || '(endpoint without id)'
  errors.push(...summaryErrors(ep, eid))
  const change = ep.attrs['data-change'] ?? ''
  if (!CHANGE_KINDS.includes(change))
    errors.push(`${eid}: data-change must be one of ${CHANGE_KINDS.join(', ')}`)
  if (!words(ep, 'data-reqs').length)
    errors.push(`${eid}: name the requirements that need it (data-reqs)`)
  errors.push(...unknownReqErrors(ep, eid, reqIds))
  if (!hasText(ep.findAll('div', 'semantics'))) {
    errors.push(
      `${eid}: div.semantics must say who calls it, what it changes, its permissions and its errors`,
    )
  }
  return [...errors, ...exampleErrors(ep, eid, change)]
}

/** The errors of the API subsection and the layers of the class diagrams. */
export function apiErrors(doc: Node, api: Node, layers: Set<string>, reqIds: string[]): string[] {
  const errors: string[] = []
  const endpoints = api.findAll('details', 'endpoint')
  if (!endpoints.length && !api.findAll('p', 'no-change').length) {
    errors.push(
      'div.api needs a details.endpoint for each added, changed or removed endpoint, function or command, or p.no-change',
    )
  }
  if (endpoints.length && !layers.has('backend')) {
    errors.push(
      '#data-api changes the API, so it needs a backend class diagram (figure.uml data-layer="backend")',
    )
  }
  const ui = sectionOf(doc, 'ui')
  if (ui && !ui.findAll('p', 'no-ui').length && !layers.has('frontend')) {
    errors.push(
      'the UI changes, so #data-api needs a div.frontend with a frontend class diagram (figure.uml data-layer="frontend")',
    )
  }
  for (const ep of endpoints) errors.push(...endpointErrors(ep, reqIds))
  return errors
}

/** `#data-api`: Data model, API and Frontend subsections. A new or changed entity or class says why. */
export function checkDataApi(doc: Node, reqIds: string[]): string[] {
  const sec = sectionOf(doc, 'data-api')
  if (!sec) return []
  const errors = modelErrors(sec.findAll('div', 'data-model')[0])
  const layers = new Set<string>()
  for (const fig of sec.findAll('figure', 'uml')) {
    const uml = umlErrors(fig)
    errors.push(...uml.errors)
    if (uml.layer !== undefined) layers.add(uml.layer)
  }
  const api = sec.findAll('div', 'api')[0]
  if (!api) return [...errors, '#data-api needs a div.api subsection (h3#api)']
  return [...errors, ...apiErrors(doc, api, layers, reqIds)]
}
