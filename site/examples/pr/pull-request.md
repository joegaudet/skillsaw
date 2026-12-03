# feat: design a machine as one interactive page

## What and why

A team could not try a state machine before it built the screen. This change adds a design
step: one page that runs the real machine with a rendered UI, a live chart, a live SCXML view
and walkthroughs. The build runs each walkthrough as a check.

- `@switchyard-ts/cli`: the commands `switchyard design new`, `design check` and `design build`
  make the page from three files: `machine.ts`, `design.ts` and `ui.html`.
- `@switchyard-ts/interop`: `toDrizzle`, `toPrisma` and `toRowCodec` give a table, a model and
  the row functions for a server, with one state column for each region.
- `@switchyard-ts/skills`: `npx switchyard-skills` also installs the `switchyard-design` skill
  and the rule `.claude/rules/switchyard-state-machines.md`.
- The guide has a new page, "Design a machine", with two example designs: an order with a
  payment, and a text editor.

The work is the "Machine designs" section of `SWITCHYARD_PLAN.md`. It is not one of the
numbered phases.

The risk is in the size: the page script (`packages/cli/src/design/player.ts`) has no test that
runs it in a browser. The quality report in `docs/quality/2026-12-02-feat-design-skill/` shows
the health of the changed code and each finding of the review.

## Checks

- [x] `pnpm format:check && pnpm build && pnpm lint && pnpm typecheck && pnpm test`
- [ ] Decorators tested under both standard and legacy modes, if any changed: no decorator
      changed.
- [x] `npx changeset` added, if a published package changed: `.changeset/design-skill.md`.
- [x] SWITCHYARD_PLAN.md updated, if a decision changed: the "Machine designs" section.

## Polish

Level medium, loop, 2 rounds, stopped at the round limit. The quality score went from 64 to 69
to 74. Round 1 (`debe71e`) fixed 11 of 27 findings, and round 2 (`38a5b0f`) fixed 10 of 24. The
record of each round is in `.skillsaw/polish/feat-design-skill/round-1.md` and `round-2.md`.

Not fixed, for the maintainer: no test runs the page script of a design in a browser, and four
of its functions are above the complexity limit.

Gates: `pnpm format:check`, `pnpm lint`, `pnpm build` and `pnpm typecheck` passed. `pnpm test`:
339 passed, 0 failed (Vitest), and 24 passed, 0 failed (script tests). `pnpm test:ember`: 16
passed, 0 failed.

Scores recomputed on 2026-12-02 with the fixed base score; the findings and fixes are from the original rounds.
