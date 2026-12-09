---
'@skillsaw/cli': minor
---

The idea one-pager and the release one-pager have an Estimate section and a Depends on cell.

- The user guesses the time to build, to Q/A and to roll out. The agent writes the guess in
  days on `section#estimate` (`data-build`, `data-qa`, `data-rollout`).
- `idea depends <dir> <other-dir>…` and `one-pager depends …` link the pages that must come
  first. `new --after <dir>` does the same.
- `build` writes a Gantt chart: one bar for each page, with a block for the build, the Q/A and
  the rollout. A page starts after the end of each page that it depends on.
- `check` fails when the chart is out of date, a link goes to no page, or the links make a
  cycle. The Estimate section is necessary on an idea, and optional on a release one-pager.
