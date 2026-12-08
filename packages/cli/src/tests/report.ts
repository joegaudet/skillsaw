// The report of a test run: the Playwright JSON reporter (with the video of each test), or JUnit XML
// from any runner (with no video). Each entry has the leaf title of the test, so a ref matches it.
import { decodeEntities } from '../core/html'
import { UsageError } from '../core/command'
import type { TestRef } from './ref'

export type RunStatus = 'pass' | 'fail' | 'skip'

export interface ReportEntry {
  title: string
  /** The file of the test (Playwright), or the class name (JUnit). */
  file: string
  status: RunStatus
  ms: number
  message?: string
  /** The absolute path of the video of the test. Only Playwright gives one. */
  video?: string
}

interface PwResult {
  status: string
  duration: number
  error?: { message?: string }
  attachments?: { name: string; path?: string }[]
}
interface PwSpec {
  title: string
  file: string
  tests: { results: PwResult[] }[]
}
interface PwSuite {
  specs?: PwSpec[]
  suites?: PwSuite[]
}

// eslint-free ANSI color codes in an error message of Playwright.
const ANSI = new RegExp(String.fromCharCode(27) + '\\[[0-9;]*m', 'g')

function pwStatus(s: string): RunStatus {
  if (s === 'passed') return 'pass'
  return s === 'skipped' ? 'skip' : 'fail'
}

function pwEntries(suite: PwSuite): ReportEntry[] {
  const own = (suite.specs ?? []).flatMap(spec =>
    spec.tests.map(t => {
      const r = t.results.at(-1)!
      const video = r.attachments?.find(a => a.name === 'video' && a.path)?.path
      const message = r.error?.message?.replace(ANSI, '')
      return {
        title: spec.title,
        file: spec.file,
        status: pwStatus(r.status),
        ms: r.duration,
        ...(message && r.status !== 'passed' ? { message } : {}),
        ...(video ? { video } : {}),
      }
    }),
  )
  return [...own, ...(suite.suites ?? []).flatMap(pwEntries)]
}

const attr = (tag: string, name: string) =>
  decodeEntities(new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? '')

function junitEntries(xml: string): ReportEntry[] {
  return [...xml.matchAll(/<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)].map(m => {
    const tag = m[1]!
    const body = m[2] ?? ''
    const failure = /<(failure|error)\b([^>]*)>/.exec(body)
    const status: RunStatus = failure ? 'fail' : /<skipped\b/.test(body) ? 'skip' : 'pass'
    return {
      title: attr(tag, 'name'),
      file: attr(tag, 'file') || attr(tag, 'classname'),
      status,
      ms: Math.round(Number(attr(tag, 'time') || 0) * 1000),
      ...(failure ? { message: attr(failure[0], 'message') } : {}),
    }
  })
}

/** Parses a report. A `.json` file is the Playwright JSON reporter; any other is JUnit XML. */
export function parseReport(text: string, path: string): ReportEntry[] {
  if (path.endsWith('.json')) return ((JSON.parse(text) as PwSuite).suites ?? []).flatMap(pwEntries)
  return junitEntries(text)
}

// shortcut: a runner that joins the suite and the title with another mark (not ' > ', ' › ', ': ',
// ' | ' or ' - ') needs the full title in the ref.
const SEPARATORS = [' > ', ' › ', ': ', ' | ', ' - ']

/** The source of a test file: playwright-bdd runs `.features-gen/<path>.feature.spec.js`. */
function sourceOf(file: string): string {
  const gen = /^(?:.*[\\/])?\.features-gen[\\/](.*)\.spec\.[cm]?[jt]s$/.exec(file)
  return gen ? gen[1]! : file
}

/**
 * The entry of the test that `ref` names: the leaf title, or the suite name (the JUnit class name),
 * a separator and the leaf title. When two tests match, the file of the ref decides. Undefined: no test of that name ran.
 *
 * @throws UsageError when two tests match and the file does not decide.
 */
export function matchRef(entries: ReportEntry[], ref: TestRef): ReportEntry | undefined {
  const hits = entries.filter(
    e => e.title === ref.name || SEPARATORS.some(s => e.title === e.file + s + ref.name),
  )
  if (hits.length < 2) return hits[0]
  const byFile = hits.filter(e => {
    const file = sourceOf(e.file)
    return ref.path.endsWith(file) || file.endsWith(ref.path)
  })
  if (byFile.length === 1) return byFile[0]
  throw new UsageError(
    `${hits.length} tests in the report have the name "${ref.name}": give each test its own name`,
  )
}
