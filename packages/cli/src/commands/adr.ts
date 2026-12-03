import { checkFile, newAdr } from '../adr/adr'
import { flag } from '../core/args'
import type { Command } from '../core/command'
import { today } from '../core/repo'
import { trackerTarget } from '../core/tracker'
import { need, runPages } from '../prd/cli'

const USAGE = `skillsaw adr <action>

  new <slug> --title T --owner O [--prd DIR [--decision DEC-n]] [--epic URL | --project URL]
      [--date YYYY-MM-DD]
                    Make docs/adr/NNNN-<slug>/index.html with the next number and print its path.
                    The runtime blocks are empty until the build, so the page is small to edit.
  build <file>… [--inline]
                    Fill the runtime blocks of each page, write Mermaid to docs/adr/_assets/ and write
                    the ADR index again. --inline also writes index.inline.html: one portable file.
  check <file>…     Print one line for each problem. Exit code 1: a page has a problem.

  <slug>    Lower case words with hyphens, for example queue-choice.
  <file>    A page or its folder, relative to the repo root.
  --title   The decision, in a few words.
  --owner   The persons who decide.
  --prd     The folder of the PRD that the ADR is for. The command links the two pages in the two directions.
  --decision  The id of the decision card of that PRD (DEC-n). The command writes the ADR link on the card.
  --epic, --project
            The epic or the project of the issue tracker that the decision is for. The page links it.
  --date    The date in the page. Default: today.`

export const command: Command = {
  name: 'adr',
  usage: USAGE,
  summary:
    'Make, build or check an ADR page: adr new <slug> --title T --owner O [--prd DIR [--decision DEC-n]] [--date D] | adr build <file> [--inline] | adr check <file>',
  run(argv, io) {
    return runPages('adr', argv, io, {
      create: args =>
        newAdr(io.cwd, {
          slug: args.positionals[1]!,
          title: need(args, 'title'),
          owner: need(args, 'owner'),
          date: flag(args, 'date') ?? today(),
          prd: flag(args, 'prd'),
          decision: flag(args, 'decision'),
          tracker: trackerTarget(args),
        }),
      check: checkFile,
    })
  },
}
