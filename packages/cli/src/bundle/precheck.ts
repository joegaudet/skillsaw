// The pre-check of the bundle. claude.ai reviews each file of a version before a reader outside the
// org can open it, and one file that it cannot review blocks the whole version. The pre-check warns
// on each file of a kind that the review can refuse. It never stops the command.

const RULES: { test: (as: string, data: string | Buffer) => boolean; why: string }[] = [
  {
    test: (as, data) => /\.html?$/i.test(as) && /\ssrcdoc\s*=/i.test(data.toString()),
    why: 'a frame with srcdoc: the review for readers outside the org cannot read its text',
  },
  {
    test: as => /\.avif$/i.test(as),
    why: 'an AVIF image: the review for readers outside the org cannot read it',
  },
]

/** One warning for each file and rule: `<path>: <rule>`. */
export function precheck(files: Map<string, string | Buffer>): string[] {
  const out: string[] = []
  for (const [as, data] of files)
    for (const rule of RULES) if (rule.test(as, data)) out.push(`${as}: ${rule.why}`)
  return out
}
