# switchyard coverage: see what the tests did not reach

Feature one-pager

After a test run, a developer runs `switchyard coverage` and sees, for each machine, the states that no test reached and the transitions that no test took. Today that report is only in the memory of the test process. The roadmap deferred the command because no test run writes the report to a file.

- **Status:** In review
- **Owner:** Joe Gaudet
- **Date:** 2026-12-02
- **PRD:** [Switchyard Coverage Command](../../prd/2026-12-02-coverage-command/index.md)
- **Draft PR:** None
- **Design review:** [switchyard coverage choices](../../design-reviews/2026-12-02-coverage-choices/index.md)

## The change and its purpose

Switchyard has a coverage recorder: `coverage(Class)` in `packages/test/src/index.ts:142`. A test calls `track(machine)`, and `report()` gives the counts and the missing parts. The recorder keeps its data in two `Set` objects (`packages/test/src/index.ts:155-156`). When the test process stops, the data is gone.

The roadmap lists the CLI as `switchyard diagram|export|import|coverage` (`SWITCHYARD_PLAN.md:116`, `PHASES.md:150`). Phase 9 deferred the command: it "needs reports serialized from test runs" (`SWITCHYARD_PLAN.md:242-243`). The command list of today has no `coverage` (`packages/cli/src/index.ts:153-168`).

This feature adds the two missing parts. A test run writes report files, from each test runner. Then `switchyard coverage` reads the files, prints the text report and can write one HTML page with the chart of each machine. The users are developers who test machines with `@switchyard-ts/test` (`README.md:37`). Start with the [UI examples](#examples): they come in the order they ship.

1

### The report becomes a file

A test run writes JSON files into `coverage/switchyard/`. Git and Prettier ignore `coverage/` already (`.gitignore:6`, `.prettierignore:4`).

2

### One format for each runner

The maintainer put no runner out of scope. A Node runner such as Vitest and a browser runner such as QUnit give the same file format.

3

### One file for each process

Vitest runs each package as a project (`vitest.config.ts:6`), in many workers. Each process writes its own files. The command merges them as a union, so no worker changes the data of a different worker.

4

### A report file is complete

A file has the full lists of states and transitions, and the graph. The command does not compile the machine module, so it needs no `--legacy` option (`packages/cli/src/bundle.ts:49-51`).

5

### Text first, then a page

The text is the text of `report().toString()` (`packages/test/src/index.ts:201-206`). The page is one file with no outside requests, as the page of `design build` is (`packages/cli/src/design/page.ts:1-2`).

6

### One decision gets an ADR

How the data goes from the test run to the file is an architecture decision with three options. The mock-ups show the explicit call, because it works in each runner. [ADR-0001](../../adr/0001-coverage-data-transport/index.md) proposes that option.

### Not in scope

- A minimum coverage that fails CI, for example a `--min` option. The maintainer did not ask for it. This is an assumption.
- A change to how `coverage()` counts. The counts of today stay.
- Line coverage of the code. This feature reports states and transitions only.

## UI examples, in delivery order

Each page is interactive. The tabs follow the order of the release steps: the report files first, then the text report, then the page. Under each page, one part shows the data and how the slice works.

### 1 The report files Steps 1 and 2

A project before and after a test run. Select the runner, run the tests, then open a report file.

[Open full page](ui/write-report.html)

[Embedded page: The report files](ui/write-report.html)

Under the hood of slice 1

### The recorder gets a data form and a writer

The recorder of today does not change how it counts. It gets a form that is safe for JSON, and one function writes that form. The function name `writeCoverage` in the mock-up is a proposal: the PRD gives the contract.

#### The object of `coverage(Class)`

- track(machine)
- report() counts, missing parts, toString()
- \+ the report as data safe for JSON

#### Report file new

- \+ version 1
- \+ machine the class name
- \+ states all, reached
- \+ transitions all, taken
- \+ graph the `Graph` of `toGraph(Class)`

1. Test file

   **A test tracks its machines**

   `track(machine)` records each state and each transition, as it does today (`packages/test/src/index.ts:160-183`).
2. End of the tests

   **The test code calls the writer one time**

   The call is the one new line in a test file. The ADR decides if this call stays explicit.
3. Node process · step 1

   **The process writes its own files**

   One file for each machine class, with a name that no other process uses. No process reads or changes a file of a different process.
4. Browser page · step 2

   **The page gives the data to the runner**

   A browser cannot write a file. The Node side of the runner gets the JSON and writes the same file format. `test-app` runs QUnit through `testem ci` (`test-app/package.json:15`).

##### 2 The text report Step 3

The terminal of a developer after a test run. Run the command, add the test that the report asks for, then run the command again.

[Open full page](ui/text-report.html)

[Embedded page: The text report](ui/text-report.html)

Under the hood of slice 2

### The command reads files and merges them

The command loads no machine module. All that it prints comes from the report files.

#### Report file

- machine, graph
- states.reached
- transitions.taken

#### Merged report new

- \+ one for each machine class
- \+ reached the union of all files
- \+ taken the union of all files
- \+ counts and missing parts as `CoverageReport`

1. switchyard coverage [dir]

   **The command finds the files**

   The default folder is `coverage/switchyard/`. The command gets its own branch in `run()`, as `design` has, because `file` is not mandatory (`packages/cli/src/index.ts:196-212`).
2. packages/cli/src/coverage/

   **It groups the files by machine**

   Files with the same machine name and the same graph are one group. A file with an unknown `version` stops the command with a clear message.
3. Merge

   **It makes the union of each group**

   A union gives the same result for each order of the files. A file that the command reads two times changes nothing.
4. Terminal

   **It prints the lines**

   For each machine: the counts, then one line for each state not reached and each transition not taken. The exit code is 0 when the command can read the files.

##### 3 The coverage page Step 4

Variant A of the page that the command writes: the chart first. Select a machine, then click a red transition in the chart or in the list, and read its line.

[Open full page](ui/coverage-page.html)

[Embedded page: A: Chart first](ui/coverage-page.html)

Variant B of the same page, with the same data. The missing parts come first, the machines are in a side column, and the chart is below.

[Open full page](ui/coverage-page-list.html)

[Embedded page: B: Missing parts first](ui/coverage-page-list.html)

Under the hood of slice 3

### The chart of the graph package, with marks

The charts in the mock-up are real output of `toSvg()` for two machines of the repo: `Fetch` (`packages/test/tests/test.test.ts:28-57`) and `TrafficLight` (`docs-app/app/machines/light.ts:17`). The counts of `Fetch` are the counts of the test at `packages/test/tests/test.test.ts:104-120`.

#### Merged report

- graph
- reached, taken

#### Coverage page new

- \+ one HTML file no outside requests
- \+ one chart for each machine
- \+ the lines of the text report

1. switchyard coverage --html

   **The command draws each graph**

   `toSvg(graph)` takes a `Graph`, not a class (`packages/graph/src/svg.ts:29-32`). The graph in the report file is sufficient.
2. packages/graph/src/svg.ts

   **The SVG names its parts**

   Each state is a `g[data-state]` (`:102`). Each transition is a `g` with `data-source`, `data-target` and `data-event` (`:150`). The command adds one class to each part: reached or not reached.
3. coverage/switchyard/index.html

   **The command writes one file**

   The file has the charts, the lists and a small script for the selection. `design build` writes its page in the same manner (`packages/cli/src/design/commands.ts:67-71`).

## Parts of the codebase

No draft PR exists. The paths come from the `main` branch at commit `203fb36`, on 2026-12-02.

| Area | Paths | What changes |
| --- | --- | --- |
| Recorder and writer | `packages/test/src/index.ts`, `packages/test/tests/test.test.ts` | The report as data, and the writer. `track()` and `report()` do not change. |
| Browser runs | `packages/test/` (a new Node entry in `package.json`), `test-app/testem.cjs`, `test-app/tests/` | The Node side that gets the data from a browser run. `test-app` uses it, so the gate proves it. |
| The command | `packages/cli/src/index.ts`, `packages/cli/src/coverage/` (new), `packages/cli/tests/` | The `coverage` branch of `run()`, the usage text, the merge and the text report. |
| The page | `packages/cli/src/coverage/` (new), `packages/cli/assets/coverage/` (new) | The page template and its build. `packages/cli/package.json` ships `assets` already. |
| The chart | `packages/graph/src/svg.ts` | No change. The command uses `toSvg()` as it is. |
| Documents | `docs-app/app/templates/testing.gts`, `packages/test/README.md`, `packages/cli/README.md`, `README.md`, `packages/skills/assets/skills/switchyard/SKILL.md` | The guide page for tests, the two package READMEs, the CLI row of the package table (`README.md:41`) and the line of the agent skill (`:119`). |
| The plan files | `SWITCHYARD_PLAN.md`, `PHASES.md` | The "Deferred" note of Phase 9 changes when the command ships. `CLAUDE.md` tells to record each plan change there. |
| Releases | `.changeset/` | One changeset for each step (`CONTRIBUTING.md:60`). |

## Release logistics

Four steps, one pull request for each. Each step ships alone and has a changeset. A release is a tag that the maintainer pushes (`CONTRIBUTING.md:58`). The repo has no feature flags, so a rollback is a revert. The release has no fixed date.

1. ### Node runners write the report files

   - **Ships:** The report as data and the writer, in a minor version of `@switchyard-ts/test`. A run of Vitest, Jest or `node --test` can write `coverage/switchyard/*.json`. No command reads the files yet.
   - **Rollback:** Before the tag: revert the pull request. After the release: revert, publish a patch version and run `npm deprecate` on the bad version. Delete `coverage/switchyard/`: git ignores it.
2. ### Browser runners write the same files

   - **Ships:** The hand-off from a browser page to the Node side of the runner, with testem as the first runner. `test-app` writes report files in `pnpm test:ember`.
   - **Rollback:** Revert the pull request, or publish a patch version that removes the Node entry. Remove the call from `test-app`. Step 1 continues to work.
3. ### `switchyard coverage` prints the text report

   - **Ships:** The command, in a minor version of `@switchyard-ts/cli`, with the usage text, the READMEs and the guide page. The "Deferred" note in `SWITCHYARD_PLAN.md` goes away.
   - **Rollback:** Revert the pull request and publish a patch version. The command is then absent, as it is today. The report files stay valid.
4. ### The coverage page

   - **Ships:** The `--html` option, which writes `coverage/switchyard/index.html` with the chart of each machine.
   - **Rollback:** Revert the pull request and publish a patch version. The text report of step 3 continues to work.

> **No rollback after:** Each step has a rollback. But a version that is on npm stays there: the rollback of a released step is a revert and a new patch version. After the release of step 1, the report format with `version: 1` is public. A later change of its shape must use a new version number.

## Interface components

| Component | For | Change |
| --- | --- | --- |
| The writer function of `@switchyard-ts/test` (proposal: `writeCoverage`) | Test code | New. In Node it writes the files. In a browser it gives the data to the runner. |
| The report as data, on the object of `coverage(Class)` | Test code, other tools | New. |
| `track()` and `report()` | Test code | No change. |
| Report files, `coverage/switchyard/*.json` | The command, other tools | New. A public format with a `version` field. |
| `switchyard coverage [dir]` | Developers, CI logs | New command. It prints the text report. |
| `switchyard coverage --html` | Developers | New option. It writes the coverage page. |
| The usage text of `switchyard` | Developers | Changed: one new command line (`packages/cli/src/index.ts:153-168`). |

## Key risks

The maintainer named the first risk as the largest concern.

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Parallel test workers. Two processes record the same machine class at the same time (`vitest.config.ts:6`). | One process writes on the data of the other process. The counts are then too low. | Each process writes only its own files. The command merges with a union. A test starts two processes for one class and compares the merged counts with the counts of one process. |
| Files of an older run stay in the folder. | A test that is gone continues to count. The counts are then too high. | The command prints the count of files and the age of the oldest file. The guide tells to delete the folder before a run. The PRD decides if the command gets an option that deletes it. |
| The folder has files from two versions of one class. | The merge mixes transitions of two different graphs. | The command merges only files with the same graph. It uses the newest graph and prints the count of files that it ignored. |
| The hand-off from a browser depends on the runner. | Step 2 takes longer, or works for testem only. | Step 2 is a separate step. The writer accepts a function for the hand-off, so a runner with no adapter can pass the JSON. A short test with testem comes before the work on step 2. |
| The report format is public after step 1. | A later change of the shape breaks other tools and older files. | The file has a `version` field. The command refuses a version that it does not know, with a clear message. |
| The writer makes the tests slower. | Developers remove the call. | The writer does its work one time, after the tests. The PRD gives a limit for the added time. |

## Migrations

This feature has no migration. Switchyard is a library with no database. The report file is a new format, and no file that exists changes.

## Infrastructure changes

This feature changes no infrastructure. CI runs the same gate commands (`.github/workflows/ci.yml`, `CONTRIBUTING.md:6-18`).

- No new npm package. The Node side for browser runs is an entry of `@switchyard-ts/test`, because a new package cannot publish through OIDC the first time (`CONTRIBUTING.md:77-81`).
- No feature flag, no environment variable in CI and no cost.

## Interview record

The questions and answers that this plan comes from. The source shows if the user gave the answer, the code gave it, or the agent assumed it. The user is Joe Gaudet, the maintainer.

| Question | Answer | Source |
| --- | --- | --- |
| What is the result for the user, in one sentence? | After a test run, a developer runs `switchyard coverage` and sees the states that no test reached and the transitions that no test took, for each machine. | Code: `SWITCHYARD_PLAN.md:116`, `:242-243`, `PHASES.md:150` |
| Who uses the feature? | Developers who test machines with `@switchyard-ts/test`. There is one group of users. | Code: `README.md:37` |
| The switchyard roadmap names a `switchyard coverage` command but no screen. What must the user see when the command runs? | "Text and a page": the command prints the counts and writes one HTML page with the chart. The one-pager has UI mock-ups. | User |
| What is not in scope for the first release of the `switchyard coverage` command in switchyard? | "Should support all test runners", in the words of the maintainer. The agent read it as: no runner is out of scope, and QUnit in a browser is in scope with Vitest. | User |
| Is a minimum coverage that fails CI (`--min`) in scope? | No. The answer about the scope named the runners only, and nobody asked for a gate. | Assumption |
| In how many slices does the `switchyard coverage` feature of switchyard ship? | "One for each part": the test run writes the report file, the command prints the text report, the coverage page. | User |
| Is the hand-off of browser runs a part of the first slice? | No. It is step 2 of four release steps, because it has its own risk. The options of the slices question did not name it. | Assumption |
| Which screen is most important to see first? | Not asked. The feature has one screen, the coverage page. | Code |
| How detailed must the UI mock-ups of the switchyard coverage page be in the one-pager? | "Clickable main flow": select a machine, see the chart, click a transition that no test took and read its line. | User |
| Is there a feature flag? Who gets the feature first? | No flag. Switchyard is a library with no flag system. All users get a release at the same time. | Code: `CONTRIBUTING.md:56-75` |
| Does the feature change stored data or the schema? | No. The library has no database. The feature adds one new file format. | Code: `packages/test/src/index.ts`, `packages/cli/src/index.ts` |
| Is there a step that cannot go back? | No. No migration changes data and no message goes to users. A version on npm stays, so a rollback is a new patch version. | Code: `CONTRIBUTING.md:72-75` |
| Does the feature need new infrastructure? | No. The command is a part of `@switchyard-ts/cli`, and CI runs the same gate. | Code: `packages/cli/package.json`, `.github/workflows/ci.yml` |
| Which risk of the `switchyard coverage` feature in switchyard gives you the most concern? | "Parallel test workers". It is the first row of the risks. | User |
| Is there a date or an event that the release must meet? | No. The plan files give no dates. | Assumption |
| Who approves the one-pager? | Joe Gaudet. He is the only author in the git history. | Code: `git log` |
| Which name do the pages of this repo get? | Switchyard. The maintainer saw the name in the accent question and did not change it. | Code: `README.md:1`, `docs/site/index.html:6` |
| The switchyard repo has no skillsaw livery. Which accent colour do you want for the skillsaw pages of switchyard (project name: Switchyard)? | "Indigo #4f46e5". It is `--brand-indigo` of the site (`docs/site/site.css:5`). | User |
| Which logo do the pages get? | `docs/logo.svg`. The README shows the same file (`README.md:3`). | Code |
| In which folders do you want the skillsaw pages? | `skillsaw/one-pagers`, `skillsaw/prd` and `skillsaw/adr`. This is the default when `docs/` has a different use: `docs/` holds the published site (`.github/workflows/pages.yml:68`), and the repo names no folder for plans. Nobody asked the maintainer. | Assumption |
| Does the repo have a format check that can change the pages? | Yes: `pnpm format:check` runs Prettier. The agent added the line `skillsaw/` to `.prettierignore`. | Code: `package.json` |

## Changes

| Date | Author | Change |
| --- | --- | --- |
| 2026-12-02 | Joe Gaudet (agent) | Draft. |
| 2026-12-02 | Joe Gaudet (agent) | Wrote the sections and the three mock-ups. Sent for review. The maintainer did not approve the plan yet. |
| 2026-12-02 | Joe Gaudet (agent) | The PRD links this page. Concept 6 links ADR-0001, which has the status Proposed. |
| 2026-12-02 | Joe Gaudet (agent) | Moved the page from `plans/` to `skillsaw/`, the default folder when `docs/` has a different use. Built again with the current CLI. |
| 2026-12-02 | Joe Gaudet (agent) | Added variant B of the coverage page (`ui/coverage-page-list.html`: the missing parts first) and the mark style `#mark=muted` of variant A, for the design review. |

The `feature-one-pager` skill of skillsaw writes this page. After each edit, run `npx @skillsaw/cli one-pager build` and `one-pager check` on it.
