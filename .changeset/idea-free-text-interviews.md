---
'@skillsaw/cli': minor
---

A feature now has three kinds of planning page, in this order: the idea one-pager, one PRD or
more with their ADRs, then the release one-pager.

- `idea new`, `ui`, `build` and `check` make the idea one-pager in `docs/ideas/`. Each section
  has a free-text block with the words of the user (`div.authored`, `data-author="human"`).
- `prd new --idea <dir>` links the PRD and the idea in the two directions.
- `one-pager new --prd <dir>` refuses a PRD that is not approved, or that has a proposed ADR,
  and links the two pages.
- The one-pager template uses the headings of the release template, with a free-text block in
  each section. `one-pager check` gives a warning over 500 words of free text.
- The `feature-one-pager` skill is now the `one-pager` skill. The `idea` skill is new.
