# Switchyard Coverage Command

Product requirements

A test run writes the coverage of each machine to report files, from each test runner. The new command `switchyard coverage` reads the files, prints the states and transitions that no test reached, and can write one HTML page with the chart of each machine. The roadmap deferred this command because no test run writes its report to a file.

- **Status:** Draft
- **Owner:** Joe Gaudet
- **Created:** 2026-12-02
- **Updated:** 2026-12-02
- **One-pager:** [switchyard coverage: see what the tests did not reach](../../one-pagers/2026-12-02-coverage-command/index.md)
- **Related:** [ADR-0001 Coverage Data Goes to the CLI Through an Explicit Write Call](../../adr/0001-coverage-data-transport/index.md)

> The context of FW-3: the item, the items that it waits for, the requirements that it covers and each part of the PRD that cites them, the endpoints, the data and the diagrams of the items that it waits for, and the rollout. The last section tells what is not in this text.

## Summary

The coverage recorder of `@switchyard-ts/test` keeps its data in the memory of the test process, so no tool can read it after the run. This PRD adds a JSON form of the report, a writer that works in Node runners and in browser runners, and the command `switchyard coverage` with a text report and an HTML page. It has 9 functional requirements, 4 non-functional requirements, 5 work items and 5 decisions. The part with the most risk is parallel test workers: two processes record the same machine class at the same time, and the merged counts must lose no data ([NFR-2](#NFR-2)).

## Glossary

- **Coverage object:** The object that `coverage(Class)` returns, with `track()` and `report()` (`packages/test/src/index.ts:142`).
- **Report data:** The JSON form of one coverage object, with the type name `CoverageData`: the full lists, the reached parts and the graph.
- **Report file:** One JSON file that holds one report data, with the name `<machine>.<id>.json`.
- **Report folder:** The folder that holds the report files: `coverage/switchyard/` below the working directory, unless the developer gives a different folder.
- **Reached, taken:** A state is reached when a tracked machine was in it. A transition is taken when a tracked machine did it. These are the words of the text report of today.
- **Merged report:** The union of the report files of one machine: a part is reached when one file or more says so.
- **Same graph:** Two report files have the same graph when their `states.all` lists are equal and their `transitions.all` lists are equal.
- **Node runner:** A test runner whose tests run in a Node process: Vitest, Jest, `node --test`.
- **Browser runner:** A test runner whose tests run in a browser page: QUnit through testem, as `test-app` does.
- **Hand-off:** The step in which a browser page gives report data to the Node side of its runner, which writes the report file.

## Future item

### FW-3 Tracking with no call in the test code

A setup file for one runner tracks each machine that a test makes and writes the files when the run stops. It needs a process-wide hook in `@switchyard-ts/core`. It can use the same report files, so it adds to the explicit call and does not replace it.

- **Kind:** Stretch goal
- **Covers:** None
- **After:** None

## Rollout and migration

The release steps are the four steps of the one-pager. The repo has no feature flag. Each step is a pull request with a changeset, and a release is a tag that the maintainer pushes (`CONTRIBUTING.md:58`). There is no migration and no backfill.

| Step | Work items | Package version | Way back |
| --- | --- | --- | --- |
| 1\. Node runners write the report files | WI-1, WI-2 | `@switchyard-ts/test`, minor | Revert, publish a patch version, run `npm deprecate` on the bad version. |
| 2\. Browser runners write the same files | WI-3 | `@switchyard-ts/test`, minor | Revert, publish a patch version. Remove the receiver from `test-app/testem.cjs`. |
| 3\. The command prints the text report | WI-4 | `@switchyard-ts/cli`, minor | Revert, publish a patch version. The report files stay valid. |
| 4\. The coverage page | WI-5 | `@switchyard-ts/cli`, minor | Revert, publish a patch version. The text report continues to work. |

Each step has a way back. A version that is on npm stays there. After the release of step 1, the report format of version 1 is public.

## Risks

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Parallel test workers: two processes record one machine class, and the merge loses data. The maintainer named this risk as the largest. | High with no mitigation: the root config runs each package as a project. | High: the counts are too low, and nobody trusts the report. | One file for each coverage object of each process (DEC-4). The merge is a union (FR-5). The test of NFR-2 runs 8 processes. |
| Report files of an older run stay in the folder. | High | Medium: a test that is gone continues to count. | `--clean` (FR-9). The guide shows `switchyard coverage --clean` before the tests. The last line gives the count of files. |
| The folder has files from two versions of one class. | Medium | Medium: wrong counts. | The command merges only files with the same graph and uses the newest group (FR-6). |
| testem gives no way to send data from the page to Node in `testem ci`. | Low | High for step 2: browser runs need a different hand-off. | The spike FW-1, with a limit of 2 days, tries two ways before WI-3. The `send` option works with no adapter. |
| The report format is public after step 1. | High | Medium: a later change breaks other tools. | The `version` field. The command refuses an unknown version (FR-6). |
| The writer makes the tests slower. | Low: one write for each coverage object. | Medium: developers remove the call. | The limit and the measure of NFR-1. |
| A static import of `node:fs` breaks browser builds that import the test package. | Medium | High: `pnpm test:ember` fails. | A dynamic import in the Node branch only, and the tests of NFR-4. |

## Open questions

- Does the maintainer approve the feature one-pager? It has the status In review. Joe Gaudet answers. This PRD stays a Draft until then.
- Which hand-off does testem permit in `testem ci`? The spike FW-1 answers it, before work item 3. Joe Gaudet decides.
- Are `toJSON`, `writeCoverage`, `SWITCHYARD_COVERAGE_DIR` and `--clean` the correct names? The agent proposed them. Joe Gaudet answers in the review of this PRD.
- The release has no date. Joe Gaudet sets one if a date becomes necessary.

## Not in this text

- **Requirements:** FR-1 A coverage object gives its report as data; FR-2 In a Node process, the writer writes one report file for each coverage object; FR-3 In a browser page, the writer gives the data to the runner; FR-4 The command prints the text report; FR-5 The command merges the files of one machine as a union; FR-6 The command refuses files that it cannot merge; FR-7 With no report file, the command says how to get one; FR-8 The command writes the coverage page; FR-9 The command can delete the report files; NFR-1 The writer adds 5% or less to the test time; NFR-2 Parallel processes lose no data; NFR-3 The coverage page does not depend on colour or on a mouse; NFR-4 The test package stays safe for a browser bundle
- **Decisions:** DEC-1 What does the developer see when the command runs?; DEC-2 Which test runners does the first release support?; DEC-3 How does the coverage data go from a test run to the command?; DEC-4 How many files does a test run write?; DEC-5 Does the command load the machine module?
- **Items:** WI-1, WI-2, WI-3, WI-4, WI-5, FW-1, FW-2
- **Sections:** Problem and context; Goals and non-goals; Customers; Internal stakeholders; Users and scenarios; Current state; Proposed state; User interface and prior art; Requirements; Data model and API changes; Security and permissions; Observability and success metrics; Work items; Alternatives considered; Interview record; Changelog

The full PRD: the file `index.md` of the folder of the PRD.
