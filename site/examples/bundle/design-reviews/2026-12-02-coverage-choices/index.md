# switchyard coverage choices

Design review

switchyard is an open-source statechart library for Ember apps. Its new command, switchyard coverage, shows the states and transitions of each machine that no test reached. Help choose its text report, its HTML page and how test workers write their data.

- **Status:** Open
- **Owner:** Joe Gaudet
- **Deadline:** None
- **Round:** 1
- **PRD:** [2026-12-02-coverage-command](../../prd/2026-12-02-coverage-command/index.md)
- **One-pager:** [2026-12-02-coverage-command](../../one-pagers/2026-12-02-coverage-command/index.md)

## Screens

### The text report in the terminal

*Step `text-report`, compare.* Which text report do you want to read in a terminal and in a CI log?

**Reason:** The command prints the result for all machines after a test run. Option A prints one block for each machine, with the same text that a test prints today with report().toString(). Then a test can prove that the command and the test run give the same text. Option B starts with a table of all machines, then lists the missing parts only for the machines that are not complete. B is easier to scan when a project has many machines. With B, the test can compare only the counts, not the text.

#### A: One block for each machine

```
$ switchyard coverage
Fetch: states 4/7, transitions 3/6
  state not reached: loading.retrying
  state not reached: done
  state not reached: timedOut
  transition not taken: loading -> done: resolve
  transition not taken: loading -> timedOut: after 1000ms / timeout
  transition not taken: loading.first -> loading.retrying: stall
TrafficLight: states 6/6, transitions 5/5

2 machines, 3 report files in coverage/switchyard
```

#### B: A table first, then the missing parts

```
$ switchyard coverage
Machine        States   Transitions   Missing
Fetch          4/7      3/6           6
TrafficLight   6/6      5/5           0

Fetch: 6 parts missing
  state not reached: loading.retrying
  state not reached: done
  state not reached: timedOut
  transition not taken: loading -> done: resolve
  transition not taken: loading -> timedOut: after 1000ms / timeout
  transition not taken: loading.first -> loading.retrying: stall

2 machines, 3 report files in coverage/switchyard
```

**Choices:**

- A: One block for each machine
- B: A table first, then the missing parts
- None of these

**Evidence:**

- [`FR-4`](../../prd/2026-12-02-coverage-command/index.html#FR-4)
- `packages/test/src/index.ts:201`
- `skillsaw/one-pagers/2026-12-02-coverage-command/ui/text-report.html:233`
- [`PRD: the text report screen`](../../prd/2026-12-02-coverage-command/index.html#ui-text)

**Source:** onePager text-report

### The coverage page: what comes first

*Step `screen-coverage-page`, compare.* Which layout helps you find a missing test and add it faster?

**Reason:** The command can also write one HTML page with the chart of each machine. Variant A shows the chart first, with one button for each machine above it. Variant B shows the list of missing parts first, with the machines in a side column, most missing parts at the top. A shows where in the machine the tests stop. B puts the next task first, and its side column has space for many machines. Both variants show the same data: click a red transition or a list entry to see its line.

#### A: Chart first

[Mock-up: stages/screen-coverage-page-a.html#pick=resolve](stages/screen-coverage-page-a.html#pick=resolve)

#### B: Missing parts first

[Mock-up: stages/screen-coverage-page-b.html#pick=resolve](stages/screen-coverage-page-b.html#pick=resolve)

**Choices:**

- A: Chart first
- B: Missing parts first
- None of these

**Evidence:**

- [`FR-8`](../../prd/2026-12-02-coverage-command/index.html#FR-8)
- [`NFR-3`](../../prd/2026-12-02-coverage-command/index.html#NFR-3)
- `skillsaw/one-pagers/2026-12-02-coverage-command/ui/coverage-page.html:262`
- `skillsaw/one-pagers/2026-12-02-coverage-command/ui/coverage-page-list.html:263`
- [`One-pager: the coverage page`](../../one-pagers/2026-12-02-coverage-command/index.html#examples)

**Source:** onePager coverage-page

### The mark of a part that no test reached

*Step `coverage-marks`, compare.* In which chart do you see the missing parts faster?

**Reason:** In both variants, a state or a transition that no test reached has a red dashed line. The dashed line makes sure that the mark does not depend on colour only (NFR-3, WCAG 2.2 criterion 1.4.1). Variant A also shows the reached parts in green, so the reader sees the progress. Variant B shows the reached parts in grey, so only the missing parts have colour, and the chart has no red and green pair.

#### A: Reached parts in green

[Mock-up: stages/coverage-marks-a.html#pick=none](stages/coverage-marks-a.html#pick=none)

#### B: Reached parts in grey

[Mock-up: stages/coverage-marks-b.html#mark=muted&pick=none](stages/coverage-marks-b.html#mark=muted&pick=none)

**Choices:**

- A: Reached parts in green
- B: Reached parts in grey
- None of these

**Evidence:**

- [`NFR-3`](../../prd/2026-12-02-coverage-command/index.html#NFR-3)
- `skillsaw/one-pagers/2026-12-02-coverage-command/ui/coverage-page.html:224`
- `skillsaw/one-pagers/2026-12-02-coverage-command/ui/coverage-page.html:240`
- [`WCAG 2.2 criterion 1.4.1`](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)

**Source:** onePager coverage-page

## Technical decisions

### How many report files does a test run write?

*Step `dec-4`, compare.* Which option do you choose for parallel test workers?

**Reason:** Vitest runs each package of the repo as a project, in parallel workers (vitest.config.ts:6). Two workers can track the same machine class at the same time, and the merged counts must lose no data (NFR-2). Option A writes one file for each coverage object of each process: no two processes write one file, but the command must merge many files. Option B writes one file for each machine class: the folder is easy to read, but two workers can write the same file at the same time, so the writes need a lock. Option C writes one file for the whole run: the command reads one file, but a reporter must collect the data of all workers, and each test runner needs its own reporter.

#### A: One file for each process

One file for each coverage object of each process. The command merges the files.

Cost: many small files, and a merge step in the command.

The PRD says: no process reads the file of a different process, so no lock is necessary.

#### B: One file for each machine

One file for each machine. Each process reads the file, merges its data and writes the file again.

Cost: a file lock, or lost data.

The PRD says: two writes at the same time lose one result. This is the largest risk.

#### C: One file for the run

One file for the full test run. Each process adds one line to the file.

Cost: an append that is safe on each platform.

The PRD says: a browser hand-off and a Node process then need the same lock.

**Choices:**

- A: One file for each process
- B: One file for each machine
- C: One file for the run
- None of these

**Evidence:**

- [`DEC-4`](../../prd/2026-12-02-coverage-command/index.html#DEC-4)
- [`NFR-2`](../../prd/2026-12-02-coverage-command/index.html#NFR-2)
- [`FR-5`](../../prd/2026-12-02-coverage-command/index.html#FR-5)
- `vitest.config.ts:6`

**Source:** prd DEC-4

## Your view

### How useful is the command?

*Step `useful`, scale.* How useful is a report of the states and transitions that no test reached, for a team that tests state machines?

**Scale:** 1 is Not useful, 5 is Very useful.

### Anything missing?

*Step `missing`, text.* What is missing from these plans, or what must change? Write "Nothing" if you have no comment.

## Interview record

| Question | Answer | Source |
| --- | --- | --- |
| What must this review decide, in one sentence? | The format of the text report, the layout of the coverage page, the mark of a part that no test reached, and DEC-4 (the report files of parallel test workers). | User |
| Which choices go into the review? | DEC-4, the text report and the coverage page (layout and mark). DEC-1, DEC-2 and DEC-3 are out: the maintainer answered them in the one-pager and ADR interviews, and the skill asks for a review only of open choices. DEC-5 is out to keep the review at 10 minutes: its option B needs one module path for each machine and the --legacy option, and does not agree with the goal "Same counts". | User. DEC-5: Assumption |
| Which screens need a second design? | The coverage page had one mock-up. The agent added variant B (ui/coverage-page-list.html: the missing parts first) and the mark style #mark=muted of variant A. The text report is terminal text, so the two formats are code stages, not mock-ups. | One-pager |
| Who reviews, and in which roles? | Engineers, designers and product owners who use Claude Code. The names come from the claude.ai sign-in. | User |
| Is there a deadline? | No deadline. The owner closes the review. | Assumption: the recommended option for a small team |
| Who sees the answers while the review is open? | Each reviewer sees only their own answers. The owner sees who answered and how far. | Assumption: the recommended option |
| Do the verdicts need other words? | No. The default words: the options A to D, or None of these. | Assumption: the recommended option |
| How do the reviewers get the review? | A claude.ai link. The owner publishes the page. | User |
| Which livery and which folders does the page get? | The livery of .skillsaw/config.json (Switchyard, #4f46e5, docs/logo.svg). The folders are skillsaw/\<kind>, because docs/ holds the site. The agent added the missing design-review folder: skillsaw/design-reviews. | Code: .skillsaw/config.json |
| Do you approve this list of steps? | Not asked yet. The review stays a draft until the owner approves the list. | Assumption |

## Changes

| Date | Author | Change |
| --- | --- | --- |
| 2026-12-02 | Joe Gaudet (agent) | Drafted the review: 4 compare steps (text report, coverage page layout, mark of a missing part, DEC-4), one scale and one free-text question. |
| 2026-12-02 | Joe Gaudet | Open. |
| 2026-12-02 | Joe Gaudet (agent) | Published on claude.ai. The link is private to the reviewers. |

Built by skillsaw from review.json.
