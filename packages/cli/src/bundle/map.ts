// The Markdown map of the bundle, for an agent: `index.md` and `llms.txt` (the llms.txt form).
// Each page has one line: its title, its kind, its status, the date of its last change, the path of
// its Markdown and its link.
import type { ViewerData } from './data'

/** Markdown link text: a bracket in a title must not end the link. */
const label = (text: string) => text.replace(/([[\]\\])/g, '\\$1')

/**
 * The map. `link` gives the full link of a page link (`adr-0003-slug`): the team link, the public
 * link or the address in the bundle.
 */
export function mapText(data: ViewerData, link: (pageLink: string) => string): string {
  const pages = data.groups.reduce(
    (n, g) => n + g.projects.reduce((m, p) => m + p.docs.length, 0),
    0,
  )
  const groups = data.groups.filter(g => g.projects.length)
  const lines = [
    `# ${data.title}`,
    '',
    `> ${pages} ${pages === 1 ? 'page' : 'pages'} in ${groups.length} ${groups.length === 1 ? 'group' : 'groups'}. Each link opens the Markdown of a page. A PRD also has items/<id>.md, the context of one work item. To open a page in the viewer, use its link. Add --<id> to the link to open a section or a card.`,
  ]
  for (const g of groups) {
    lines.push('', `## ${g.title || 'Not placed'}`, '')
    for (const p of g.projects)
      for (const d of p.docs) {
        const facts = [d.label, d.status, d.date && `changed ${d.date}`, link(d.link)]
          .filter(Boolean)
          .join(' · ')
        const name = label(d.title)
        const item = d.md ? `[${name}](${d.md})` : `${name} (no Markdown: a browser draws its text)`
        lines.push(`${'  '.repeat(d.depth)}- ${item}: ${facts}`)
      }
  }
  if (data.indexes.length) {
    lines.push('', '## Indexes', '')
    for (const i of data.indexes)
      lines.push(`- ${i.md ? `[${label(i.title)}](${i.md})` : label(i.title)}: ${link(i.link)}`)
  }
  return lines.join('\n') + '\n'
}
