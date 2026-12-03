// The pull requests of a stack, bottom up: from `gh stack`, else from the base branch of each one.
import { UsageError } from '../core/command'
import type { Exec } from './exec'

export interface StackPr {
  number: number | undefined
  head: string
  base: string
}

interface ViewJson {
  trunk: string
  branches: { name: string; isMerged?: boolean; pr?: { number: number } }[]
}

/** The stack of `gh stack view --json` with no merged branch, or undefined with no gh stack. */
function fromGhStack(exec: Exec): StackPr[] | undefined {
  const r = exec('gh', ['stack', 'view', '--json'])
  if (!r || r.code !== 0) return undefined
  let view: ViewJson
  try {
    view = JSON.parse(r.stdout) as ViewJson
  } catch {
    return undefined
  }
  if (!Array.isArray(view.branches)) return undefined
  let base = view.trunk
  return view.branches
    .filter(b => !b.isMerged)
    .map(b => {
      const pr = { number: b.pr?.number, head: b.name, base }
      base = b.name
      return pr
    })
}

interface ListPr {
  number: number
  headRefName: string
  baseRefName: string
}

/** The chain of open pull requests through the current branch, by `baseRefName`. */
function fromBaseBranches(exec: Exec, cwd: string, repo: string | undefined): StackPr[] {
  const branch = exec('git', ['-C', cwd, 'branch', '--show-current'])?.stdout.trim() ?? ''
  const fields = ['--json', 'number,headRefName,baseRefName']
  const args = ['pr', 'list', '--state', 'open', '--limit', '1000', ...fields]
  const r = exec('gh', [...args, ...(repo ? ['--repo', repo] : [])])
  if (!r || r.code !== 0)
    throw new UsageError(
      `cannot list the pull requests: ${r?.stderr.trim() || 'gh is not installed'}`,
    )
  const prs = JSON.parse(r.stdout) as ListPr[]
  const byHead = new Map(prs.map(p => [p.headRefName, p]))
  const start = byHead.get(branch)
  if (!start) throw new UsageError(`the branch ${branch || '(none)'} has no open pull request`)
  const chain = [start]
  const seen = new Set([start.headRefName])
  const visit = (p: ListPr) => {
    if (seen.has(p.headRefName))
      throw new UsageError(`the base branches make a loop at ${p.headRefName}`)
    seen.add(p.headRefName)
  }
  for (let below = byHead.get(start.baseRefName); below; below = byHead.get(below.baseRefName)) {
    visit(below)
    chain.unshift(below)
  }
  for (;;) {
    const top = chain.at(-1)!
    const above = prs.filter(p => p.baseRefName === top.headRefName)
    // shortcut: a fork (two pull requests on one branch) is refused; a tree of stacks is not supported.
    if (above.length > 1)
      throw new UsageError(
        `${above.length} pull requests are on ${top.headRefName} (${above.map(p => `#${p.number}`).join(', ')}): the stack has a fork`,
      )
    if (!above.length) break
    visit(above[0]!)
    chain.push(above[0]!)
  }
  return chain.map(p => ({ number: p.number, head: p.headRefName, base: p.baseRefName }))
}

/** The pull requests of the stack of the current branch, bottom up. */
export function readStack(exec: Exec, cwd: string, repo: string | undefined): StackPr[] {
  return fromGhStack(exec) ?? fromBaseBranches(exec, cwd, repo)
}
