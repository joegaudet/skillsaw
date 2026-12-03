// The Claude Code PreToolUse hook: it stops a write to an issue tracker or a document tool when its
// text is not ASD-STE100. The agent gets the problems and writes the text again.
import { loadConfig } from '../core/config'
import { formatProblem, lintText } from './prose'

// The tools that write text for people: save_issue, create_comment, notion-update-page and others.
export const WRITE_TOOL = /^mcp__.+__(?:[\w-]*[_-])?(?:save|create|update|add|post)[_-]/i
// Mail, chat and calendar tools send messages. They are not in scope.
const MESSAGE_TOOL = /mail|outlook|slack|teams|discord|chat|calendar/i
// A Composio call runs other tools. Only the writes to a tracker or a document tool are in scope.
const COMPOSIO = /COMPOSIO_MULTI_EXECUTE_TOOL$/
const COMPOSIO_WRITE =
  /^(?:LINEAR|GITHUB|GITLAB|JIRA|CONFLUENCE|NOTION|ASANA|CLICKUP|SHORTCUT|TRELLO)_.*(?:CREATE|UPDATE|ADD|POST|SAVE|COMMENT)/i
// The fields that hold text for people. Ids, names and URLs are not in scope.
const TEXT_KEYS = new Set([
  'title',
  'description',
  'body',
  'content',
  'text',
  'comment',
  'summary',
  'message',
])

type Json = unknown

/** Each text field below `value`, at any depth. */
function texts(value: Json, key = ''): string[] {
  if (typeof value === 'string') return TEXT_KEYS.has(key.toLowerCase()) ? [value] : []
  if (Array.isArray(value)) return value.flatMap(v => texts(v, key))
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([k, v]) => texts(v, k))
}

const record = (v: Json): Record<string, Json> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, Json>) : {}

/** The texts that the tool call writes, or none when the tool is not a write. */
export function writtenTexts(toolName: string, input: Json): string[] {
  if (COMPOSIO.test(toolName)) {
    const tools = record(input).tools
    return (Array.isArray(tools) ? tools : [])
      .map(record)
      .filter(t => COMPOSIO_WRITE.test(String(t.tool_slug ?? '')))
      .flatMap(t => texts(t.arguments))
  }
  return WRITE_TOOL.test(toolName) && !MESSAGE_TOOL.test(toolName) ? texts(input) : []
}

/**
 * The answer of the hook to one PreToolUse event: the reason to stop the call, or null.
 * A repo turns the hook off with `"prose": { "hook": false }` in `.skillsaw/config.json`.
 */
export function hookReason(event: string, root: string): string | null {
  const e = record(JSON.parse(event) as Json)
  if (record(loadConfig(root).raw.prose).hook === false) return null
  const problems = writtenTexts(String(e.tool_name ?? ''), e.tool_input).flatMap(t =>
    lintText(t).map(formatProblem),
  )
  if (!problems.length) return null
  return [
    'skillsaw: this text is not ASD-STE100 (rules/simplified-technical-english.md). Write it again, then call the tool again.',
    ...problems.map(p => `  - ${p}`),
  ].join('\n')
}
