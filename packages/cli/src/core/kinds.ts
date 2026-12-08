/**
 * The artifact types that skillsaw builds. Each type has one folder of pages and one index.
 * `skill` is the skill that writes the pages of the type. A type with no skill has pages that a
 * person writes: its command makes and builds them.
 */
export const KINDS = {
  adr: { label: 'ADR', title: 'Architecture decision records', dir: 'docs/adr', skill: 'adr' },
  prd: { label: 'PRD', title: 'Product requirements', dir: 'docs/prd', skill: 'prd' },
  'one-pager': {
    label: 'One-pager',
    title: 'Feature one-pagers',
    dir: 'docs/one-pagers',
    skill: 'feature-one-pager',
  },
  walkthrough: {
    label: 'Walkthrough',
    title: 'Walkthroughs',
    dir: 'docs/walkthroughs',
    skill: 'walkthrough',
  },
  quality: {
    label: 'Quality report',
    title: 'Code quality reports',
    dir: 'docs/quality',
    skill: 'code-quality',
  },
  'design-review': {
    label: 'Design review',
    title: 'Design reviews',
    dir: 'docs/design-reviews',
    skill: 'design-review',
  },
  triage: { label: 'Triage', title: 'Triage runs', dir: 'docs/triage', skill: 'triage' },
  note: { label: 'Note', title: 'Notes', dir: 'docs/notes' },
  'qa-steps': { label: 'Q/A steps', title: 'Q/A steps', dir: 'docs/qa-steps' },
} as const

export type Kind = keyof typeof KINDS

export function isKind(value: string): value is Kind {
  return Object.hasOwn(KINDS, value)
}
