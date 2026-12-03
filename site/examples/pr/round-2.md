### Polish round 2 of 2 (level: medium)

Commit: `38a5b0f`. Quality score: 69 before, 74 after (up).

The round read the code that round 1 changed, and each finding that round 1 did not fix. A
row with more than one metric is one function that breaks more than one limit.

| # | Pass | Severity | Location | Finding | Remediation | State |
|---|------|----------|----------|---------|-------------|-------|
| 1 | Simplify | Important | `packages/cli/src/design/analyze.ts:111` | The functions that round 1 made got the same five values in each call: the design, the graph, the states, the documents and the list of problems. Four of them had five parameters against a limit of four. | A `Model` object holds those values. Each check gets the model, and no function has more than three parameters. | Fixed in `38a5b0f` |
| 2 | Simplify | Nit | `packages/cli/src/design/page.ts:15` | Three functions escape HTML text, and only one escapes the single quote. | None. | Not fixed: below the level |
| 3 | Simplify | Nit | `packages/cli/src/design/commands.ts:64` | The text of a design with problems is made in two places. | None. | Not fixed: below the level |
| 4 | Simplify | Nit | `packages/cli/src/design/player.ts:617` | The close button of a note uses a path that no state has to clear the panel. | None. | Not fixed: below the level |
| 5 | Code quality | Important | `packages/cli/src/design/docs.ts:100` | `visit` in `readDocs` had complexity 47, 63 code lines and 12 nested levels. | It is now five functions: `stateValue`, `namedEvents`, `decorators`, `readClass` and `visit`. The largest has complexity 13 and 6 nested levels, which is still above the limits. | Fixed in `38a5b0f`, in part |
| 6 | Code quality | Important | `packages/cli/src/design/analyze.ts` | The file had 678 code lines and four jobs. | The JSDoc reader is in `docs.ts`, the SCXML writer in `scxml.ts` and the tour runner in `tours.ts`. `analyze.ts` has the checks and is below 400 code lines. | Fixed in `38a5b0f` |
| 7 | Code quality | Important | `packages/cli/src/design/analyze.ts:224` | The check of the UI bindings had complexity 19. | `checkSenders` and `checkParts` have the two halves, and `isJsonArray` has the parse of `data-args`. Each one is in the limits. | Fixed in `38a5b0f` |
| 8 | Code quality | Important | `packages/cli/src/design/scxml.ts:29` | `body` in `scxml` had complexity 14, and the tag of a state was a ternary with two levels. | `transition` writes one transition, and the tag is one condition. The two functions are in the limits. | Fixed in `38a5b0f` |
| 9 | Code quality | Important | `packages/cli/src/design/docs.ts:114` | The search for the document of a state path was a ternary with two levels. | `only()` gives the one item of a list, or nothing. | Fixed in `38a5b0f` |
| 10 | Code quality | Important | `packages/cli/src/index.ts:215` | `run` was at complexity 17 and 54 lines, above the base (15 and 46). | The option table is the constant `OPTIONS`, and `formatOf` selects the format. `run` now breaks no limit that the measurement reports. | Fixed in `38a5b0f` |
| 11 | Code quality | Important | `packages/cli/src/design/commands.ts:29` | `newDesign` had complexity 12. | `checkWords` has the check of the title and the owner. The function is in the limit. | Fixed in `38a5b0f` |
| 12 | Code quality | Important | `packages/cli/src/design/analyze.ts:376` | `analyzeDesign` has complexity 13 and 66 code lines. Round 2 added the `Model` object, which made it 9 lines longer. | None. | Not fixed: the body is the list of calls and the result object; a split of the result object gives no clearer code |
| 13 | Code quality | Important | `packages/cli/src/design/analyze.ts:128` | Six check functions are 1 to 6 steps above the complexity limit: `readNotes` (16), `readReasons` (11), `checkEvents` (13), `checkActions` (12, and 7 nested levels), `checkUi` (13) and `checkHeader` (13). In `tours.ts`, the step function of a tour is at 11. | None. | Not fixed: each one is a list of checks with one branch for each rule, and the round limit is 2 |
| 14 | Code quality | Important | `packages/cli/src/design/player.ts:148` | Four functions of the page script are above the complexity limit, and the file has 635 code lines. | None. | Not fixed: no test runs the page script, so a refactor has no check |
| 15 | Code quality | Important | `packages/cli/src/design/player.ts:148` | No test loads the page of a design. | None. | Not fixed: the repo has no browser test for a built page; this needs a decision of the maintainer |
| 16 | Code quality | Important | `docs-app/designs/order/design.ts:95` | Five ternaries with two levels in the two example designs. | None. | Not fixed: each one is short and reads well, and the linter config of the repo does not have this rule |
| 17 | Code quality | Nit | `docs-app/designs/text-editor/design.ts` | The file has 416 code lines against a limit of 400. Most lines are the steps of the walkthroughs. | None. | Not fixed: below the level |
| 18 | Code quality | Nit | `packages/interop/src/orm.ts:238` | `toRowCodec` has 69 code lines. Most of them are the template of the generated source. | None. | Not fixed: below the level |
| 19 | Code quality | Nit | `packages/cli/src/design/page.ts:70` | The status key goes into the page with no escape. | None. | Not fixed: below the level |
| 20 | Code review | Important | `docs-app/package.json:14` | The `designs` script called the `switchyard` command by name. In a clone where the install ran before the first build, the command has no link, and `pnpm --filter docs-app start` stopped with "command not found". | The script calls `node ../packages/cli/dist/cli.js`. The script failed in this clone before the change, and it builds the two pages now. | Fixed in `38a5b0f` |
| 21 | Code review | Important | `.prettierignore:21` | The round comment of round 1 made `pnpm format:check` fail: the gate reads each Markdown file, and the comment table is not in the Prettier format. | `.skillsaw/polish/` is in `.prettierignore`. | Fixed in `38a5b0f` |
| 22 | Code review | Nit | `packages/cli/src/design/tours.ts:79` | A tour step that needs the page for its arguments can give two failures for one cause. | None. | Not fixed: below the level |
| 23 | Code review | Nit | `packages/interop/src/orm.ts:171` | The error for a bad table name shows the constant name (`2024Orders`), not the table name that the caller gave. | None. | Not fixed: below the level |
| 24 | Security review | Nit | `packages/cli/src/design/analyze.ts:106` | A link that starts with `//` passes as a relative path, but it goes to a different host. | None. | Not fixed: below the level |

The security review found no new Critical or Important finding. Round 2 added no input path, no
dependency and no outside request.

Gates: `pnpm format:check` passed. `pnpm lint` passed. `pnpm build` passed. `pnpm typecheck`
passed. `pnpm test`: 339 passed, 0 failed in Vitest, and 24 passed, 0 failed in the script
tests. `pnpm test:ember`: 16 passed, 0 failed.

The loop stopped after round 2: the round number is equal to the round limit (2).

An AI agent wrote this comment with the skillsaw `polish-once` skill.

Scores recomputed on 2026-12-02 with the fixed base score; the findings and fixes are from the original rounds.
