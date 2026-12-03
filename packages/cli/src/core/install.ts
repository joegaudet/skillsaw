import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { payloadDir } from './paths'

export { payloadDir }

function files(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  )
}

/** The files of one payload folder. In `skills`, only a folder with a `SKILL.md` is a skill. */
function payloadFiles(source: string, from: string): string[] {
  if (from !== 'skills' || !existsSync(source)) return files(source)
  return readdirSync(source)
    .filter(name => existsSync(join(source, name, 'SKILL.md')))
    .flatMap(name => files(join(source, name)))
}

const START = '<!-- skillsaw:start -->'
const END = '<!-- skillsaw:end -->'
const BLOCK = `${START}
## skillsaw skills

This repo uses the skillsaw skills. Each skill is a folder with a \`SKILL.md\` file.

- Skills: \`.agents/skills/<name>/SKILL.md\`. Read the file of a skill before you do its task.
- Rules: \`.agents/rules/*.md\`. Obey each rule in all work.
- Each skill starts with an interview. Ask only the questions that the repo does not answer.
- After an install, do the \`.agents/skills/configure/SKILL.md\` skill one time: it sets the
  livery, the folders and the issue tracker of the repo.
${END}`

/** Each copy that an install makes: payload folder, then target folder in the host repo. */
const TARGETS: [string, string][] = [
  ['skills', '.claude/skills'],
  ['rules', '.claude/rules'],
  ['agents', '.claude/agents'],
  ['skills', '.agents/skills'],
  ['rules', '.agents/rules'],
]

/** The text of `AGENTS.md` with the skillsaw block, which replaces an older block. */
function withBlock(old: string): string {
  const at = old.indexOf(START)
  const end = old.indexOf(END)
  return at !== -1 && end > at
    ? old.slice(0, at) + BLOCK + old.slice(end + END.length)
    : (old ? old.replace(/\n*$/, '\n\n') : '') + BLOCK + '\n'
}

/**
 * Copies the skills and rules into a repo, and replaces older copies.
 * Claude Code reads `.claude/`. Other agents read `.agents/` through a block in `AGENTS.md`.
 * Returns the paths that it writes.
 */
export function install(
  repo: string,
  { dryRun = false, keepAgents = false }: { dryRun?: boolean; keepAgents?: boolean } = {},
): string[] {
  const payload = payloadDir()
  const written: string[] = []
  for (const [from, to] of TARGETS) {
    const source = join(payload, from)
    for (const file of payloadFiles(source, from)) {
      const target = join(repo, to, relative(source, file))
      written.push(target)
      if (!dryRun) cpSync(file, target)
    }
  }
  // A local install keeps the AGENTS.md of the team as it is.
  if (keepAgents) return written
  const agents = join(repo, 'AGENTS.md')
  written.push(agents)
  if (!dryRun)
    writeFileSync(agents, withBlock(existsSync(agents) ? readFileSync(agents, 'utf8') : ''))
  return written
}
