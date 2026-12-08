---
'@skillsaw/cli': minor
---

A new house style for all pages, with levels of detail. Each page has the same top: the kind, the title, a TL;DR sentence and the status, the owner and the date. A picture goes beside the TL;DR where one fits. Each section has an emoji tile, a one-line summary and a fold with the detail. Each fold has the same control, and a row opens from its title. A feature toolbar links the documents of the feature with their status. "On this page" on the right shows the sections, the sections that the reader read and the read progress. The top bar has one group of layout switches: density, align (left, center, right) and width (fixed, full bleed).

The one-pager is the hub and the living summary of the feature, with slices, a release stepper and no open decision. Seven PRD sections are now optional. The ADR shows its decision under the header. A walkthrough has a tab for each flow and a tour of one step at a time. The new `qa-steps` kind (`skillsaw qa-steps new|build|check`) and skill make the Q/A steps of a feature, with an optional Loom video.

Each kind index uses the page frame, with one row for each page. The knowledge base viewer shows "On this page" in its frames (`&onpage=1`), lists only pages in its tree, and keeps one Share button.

Tests on the page. A PRD criterion, a Q/A check or a walkthrough step names the test that proves it (`data-test`, or `test` in `steps.json`), usually a Gherkin scenario in a `.feature` file. The page shows a status pill and a fold with two tabs: the scenario (Given, When, Then) and its implementation (the step definitions), with the harnesses that the steps drive. A Tests section shows the summary, the harnesses and, in a PRD, the coverage of each requirement. `build --run` runs the `tests` command of the config, reads a Playwright JSON or JUnit report, writes `run.json`, and cuts a GIF of each Q/A check from its Playwright video. A test that is not in the repo shows as a suggested test, and a scenario with `@planned` shows as Planned. `check` gives an error for a test that is not found and a warning for an item with no test.

The new `e2e-tests` skill writes the end-to-end tests of a feature from the PRD criteria: feature files grouped by area, step definitions that drive Harnessed harnesses with `should` matchers, and a harness for each component that has none. The new rule `skillsaw-tests` gives the procedure that the `qa-steps` and `walkthrough` skills also follow.
