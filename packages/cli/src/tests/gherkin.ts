// A Gherkin test: a Scenario of a `.feature` file, with the Background of the file and the step
// definitions of the repo that its steps match. The page shows the scenario (Given, When, Then)
// in one tab and the step definitions, which drive the harnesses, in the Implementation tab.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { blockAt, repoFile, type TestRef } from './ref'

export interface StepDefinition {
  /** The path of the file from the repo root. */
  path: string
  /** The absolute path of the file. */
  file: string
  line: number
  source: string
  pattern: RegExp
}

export interface Scenario {
  file: string
  line: number
  /** The Background of the file, then the tags and the scenario. */
  source: string
  /** True when the scenario or its feature has the tag `@planned`. */
  planned: boolean
  steps: { keyword: string; text: string }[]
  definitions: StepDefinition[]
  /** The text of each step that matches no step definition. */
  unmatched: string[]
}

const STEP = /^\s*(Given|When|Then|And|But|\*)\s+(.*\S)\s*$/
const CUCUMBER_PARAMS: Record<string, string> = {
  int: '-?\\d+',
  float: '-?\\d*\\.?\\d+',
  word: '[^\\s]+',
  string: `(?:"[^"]*"|'[^']*')`,
  '': '.*',
}

/**
 * A Cucumber expression as a regex: `{int}`, `{float}`, `{word}`, `{string}` and `{}`, a custom
 * type as any text, and `(text)` as optional text.
 */
// shortcut: the alternative text `a/b` of a Cucumber expression is not read; it matches only as
// it is written. Add it when a repo uses it.
export function stepPattern(expression: string): RegExp {
  let out = ''
  for (const part of expression.split(/(\{[^}]*\}|\([^)]*\))/)) {
    if (part.startsWith('{')) out += CUCUMBER_PARAMS[part.slice(1, -1)] ?? '.+?'
    else if (part.startsWith('(')) out += `(?:${escape(part.slice(1, -1))})?`
    else out += escape(part)
  }
  return new RegExp(`^${out}$`)
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const DEFINITION =
  /^\s*(?:export\s+)?(?:await\s+)?(?:Given|When|Then|Step|defineStep)\(\s*(?:(['"`])((?:\\.|(?!\1).)*)\1|\/((?:\\\/|[^/])+)\/([a-z]*))/

const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'tmp', 'docs', 'coverage'])

/** The code files of the repo that can hold step definitions. */
function codeFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name) || name.startsWith('.')) continue
    const path = join(dir, name)
    if (statSync(path).isDirectory()) codeFiles(path, out)
    else if (/\.(?:[cm]?[jt]s|gts|gjs)$/.test(name)) out.push(path)
  }
  return out
}

/** Each step definition of the repo. */
export function stepDefinitions(root: string): StepDefinition[] {
  const out: StepDefinition[] = []
  for (const file of codeFiles(root)) {
    const text = readFileSync(file, 'utf8')
    if (!/\b(?:Given|When|Then|Step|defineStep)\(/.test(text)) continue
    const lines = text.split('\n')
    lines.forEach((l, i) => {
      const m = DEFINITION.exec(l)
      if (!m) return
      let pattern: RegExp
      try {
        pattern = m[3] !== undefined ? new RegExp(m[3], m[4]) : stepPattern(m[2]!)
      } catch {
        return
      }
      out.push({
        path: relative(root, file).split(sep).join('/'),
        file,
        pattern,
        ...blockAt(lines, i),
      })
    })
  }
  return out
}

/** The lines of a block that starts at `start`, to the next scenario, rule or feature. */
function scenarioEnd(lines: string[], start: number): number {
  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    if (/^\s*(?:Scenario|Example|Rule|Feature|Background)\b/.test(lines[i]!)) {
      end = i
      break
    }
  }
  // The tags of the next scenario and the blank lines are not part of this one.
  while (end > start + 1 && /^\s*(?:@.*)?$/.test(lines[end - 1]!)) end--
  return end
}

/** The tag lines just above line `at`. */
function tagsAbove(lines: string[], at: number): number {
  let i = at
  while (i > 0 && /^\s*@/.test(lines[i - 1]!)) i--
  return i
}

const dedent = (block: string[]) => {
  const indent = Math.min(...block.filter(l => l.trim()).map(l => /^\s*/.exec(l)![0].length))
  return block.map(l => l.slice(indent)).join('\n')
}

/**
 * Finds the scenario `ref.name` in a `.feature` file of the repo, with the Background of the file
 * and the step definitions that its steps match. Undefined: the file or the scenario is not there.
 */
// shortcut: each row of a Scenario Outline is one test in a report, with the row in its title; the
// page reads the result of a test whose title is the name of the outline only.
export function findScenario(
  root: string,
  ref: TestRef,
  definitions = stepDefinitions(root),
): Scenario | undefined {
  const file = repoFile(root, ref.path)
  if (!file) return undefined
  const lines = readFileSync(file, 'utf8').split('\n')
  const name = new RegExp(`^\\s*Scenario(?: Outline)?:\\s*${escape(ref.name)}\\s*$`)
  const start = lines.findIndex(l => name.test(l))
  if (start < 0) return undefined
  const from = tagsAbove(lines, start)
  const scenario = lines.slice(from, scenarioEnd(lines, start))
  const bg = lines.findIndex(l => /^\s*Background:/.test(l))
  const background = bg < 0 ? [] : lines.slice(bg, scenarioEnd(lines, bg))
  const feature = lines.findIndex(l => /^\s*Feature:/.test(l))
  const tags = [
    ...lines.slice(tagsAbove(lines, Math.max(feature, 0)), Math.max(feature, 0)),
    ...scenario,
  ]
  const steps = [...background, ...scenario].flatMap(l => {
    const m = STEP.exec(l)
    return m ? [{ keyword: m[1]!, text: m[2]! }] : []
  })
  const used: StepDefinition[] = []
  const unmatched: string[] = []
  for (const step of steps) {
    const def = definitions.find(d => d.pattern.test(step.text))
    if (!def) unmatched.push(step.text)
    else if (!used.includes(def)) used.push(def)
  }
  return {
    file,
    line: start + 1,
    source: background.length ? `${dedent(background)}\n\n${dedent(scenario)}` : dedent(scenario),
    planned: tags.some(l => /(^|\s)@planned\b/.test(l)),
    steps,
    definitions: used,
    unmatched,
  }
}
