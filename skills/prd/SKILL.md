---
name: prd
description: Write a product requirements document (PRD) as one interactive HTML page from the approved feature one-pager, with current and proposed state, FR and NFR requirements with Given/When/Then criteria, work items and Mermaid diagrams, for existing code or a greenfield product. Use when the user asks for a PRD, a product spec, a feature spec, a requirements document, or "write what we will build".
---

# PRD

A PRD is the low-level specification of one feature, from its one-pager. It is one HTML page, `docs/prd/YYYY-MM-DD-slug/index.html`, and the source of truth:
you edit it, the CLI builds and checks it. The CLI also writes `docs/prd/index.html` (do not
edit it) and `docs/prd/_assets/` (Mermaid).

**Language and rules.** Write in ASD-STE100 (`simplified-technical-english.md`). Find each named rule in `.claude/rules/`, `.agents/rules/` or `${CLAUDE_PLUGIN_ROOT}/rules/`, in that order.

**Design system.** Before each mock-up, do the design system procedure of `skillsaw-interviews.md` (section 10).

**Publish.** After each `new` or `build`, do the publish procedure of `skillsaw-interviews.md` (section 9).

| File | Contents |
|------|----------|
| [reference/interview.md](reference/interview.md) | Sources and question bank |
| [reference/sections.md](reference/sections.md) | Config, the layout, the optional sections, and the rules of each section |
| [reference/diagrams.md](reference/diagrams.md) | The diagram contract |
| [reference/ui.md](reference/ui.md) | Screens, the walkthrough link, prior art |
| [reference/example.html](reference/example.html) | A complete PRD of an invented product. Use it for the content of each block. For the layout, copy the markup of the page of `prd new`. |
| [reference/example-mockup.html](reference/example-mockup.html) | Its mock-up page |

The example cites an invented repo, so `check` reports its paths in your repo. Its runtime
blocks (`skillsaw:style`, `skillsaw:script`) are empty, as in a page of `prd new`: `build` fills them.

## Two variants

The default variant, **standard**, describes a change to a thing that exists. **Greenfield**
(`--greenfield`) describes a new product, service or module: it has *Landscape and constraints*
in place of *Current state*, and diagrams and screens with one state.
`<meta name="prd:kind">` has the variant, and `check` applies its rules. If a greenfield PRD
changes existing behaviour, set the meta to `standard` and replace *Landscape* with *Current
state*.

## Procedure

### 1. Find the one-pager

1. Look in `docs/one-pagers/` (or `docs.one-pager` of `.skillsaw/config.json`). The status is
   `data-status` of `dd[data-meta="status"]`. Approved is `approved`, `building` or `shipped`.
2. Approved: read all of it, with `ui/`, `#release` and `#interview`. It is the first source.
3. Not approved: tell the user and ask the first question of the bank. If the user continues,
   the PRD stays Draft until the one-pager is approved.
4. None: recommend the `feature-one-pager` skill first, because the PRD details its plan. If the
   user declines, continue and record it in the interview record.

### 2. Read

1. Read the index (`npx @skillsaw/cli markdown docs/prd`) or the folder names in `docs/prd/`. If a PRD covers the feature, change it. Do not make a second one.
2. Read the sources in `reference/interview.md`. Collect `path:line` references.
3. Do the livery procedure and the folder check of `skillsaw-interviews.md` (sections 6 and 7).

### 3. Interview

Do the interview of `skillsaw-interviews.md` with `reference/interview.md`. Put each thing that
stays open into *Open questions*. Write a compliance regime that the user names into
`prd.regimes` before `prd new`.

### 4. Make the page

```sh
npx @skillsaw/cli prd new <slug> --title "<Name>" --owner "<Owner>" [--one-pager docs/one-pagers/<dir>] [--greenfield]
```

The title is a short name ("Notebook Export Jobs"). The command prints the path, the compliance
regimes and the status of a one-pager that is not approved. `--one-pager` links the one-pager in
`dd[data-meta="one-pager"]` (else None), writes the link back into `dd[data-meta="prd"]` of the
one-pager, and builds it. Do not edit those cells: the two `check` commands fail if one page does
not link the other.

Edit the page in parts that you can read in one piece. After `build`, edit only between
`<header>` and `<p class="foot">`.

### 5. Write the page

Replace each `{{…}}` placeholder by the rules of [reference/sections.md](reference/sections.md).

- Keep the layout of the page of `prd new`. Each section has its `h2`, then a one-line summary,
  then the detail in a `details.more` fold. Each fold summary names its content ("Show the
  risks"). Requirements, work items, future work and decisions are rows with a fold.
- The summary links up to the one-pager and has the table Problem, Change, Scope, Top risk and
  Ships as. It does not repeat the one-pager.
- Seven sections are optional: glossary, customers, stakeholders, current state, observability,
  future work and alternatives. Delete each one that has no content.
- An open decision goes only into *Open questions* or into an ADR. The one-pager has no open
  decision.

- Take the problem, users, scope, risks and release steps from the one-pager unchanged.
- Open each file that you cite.
- An agent writes changelog rows as "<owner> (agent)".
- Give facts: numbers, names, limits, `path:line`, flags. No words such as `robust`. No sentence
  that only introduces a section.
- Write "Unknown" for a fact that is not known, and add it to *Open questions*.

#### A decision that needs an ADR

A decision needs an ADR when it chooses a runtime, a store, a module or service boundary, a
protocol or a library, or is expensive to undo. Do the ADR before the dependent parts:

1. Write the `DEC-n` card. Mark your recommendation `tr.chosen`.
2. Build the PRD (step 6).
3. Do the `adr` skill with `adr new <slug> … --prd docs/prd/<dir> --decision DEC-n`. It writes the
   ADR under *Related* and `p.adr` on the card. Do not write them by hand.
4. If the ADR chose a different option, move `tr.chosen`, change the dependent sections and add a
   changelog row.

#### A decision or a screen for a design review

When a card or a screen has two or more real options, offer the `design-review` skill. Start
one only on a yes, with the cards and screens that the user chooses.

1. Write the cards as for an ADR. Build the PRD, then run `review new <slug> … --from-prd docs/prd/<dir> --decisions DEC-1,DEC-3`.
   It writes the `p.review` line on each card. Do not write it by hand.
2. The PRD stays Draft until each linked review is `applied`.
3. After the close, apply the results as `design-review` says ("Apply the results to the
   PRD"): the chosen option on each card, "Review" interview rows, `data-state="applied"`. The
   user approves the edits. For a split, the owner decides in the question UI.

If the one-pager links a review (`dd[data-meta="review"]`), use the results in its
`responses.json`, with the source "Review".

### 6. Build and check

```sh
npx @skillsaw/cli prd build docs/prd/<dir>/index.html
npx @skillsaw/cli prd check docs/prd/<dir>/index.html
```

`build` fills the runtime blocks, writes the index, and writes `_assets/mermaid.min.js` when it
is missing or of a different version. `--inline` also writes `index.inline.html` (about 3 MB) to
send as one file. Do not edit or commit it: add it to `.gitignore`.

Besides the section rules, `check` finds:

- a placeholder, an old runtime, a duplicate id, a missing Mermaid asset;
- a diagram element with no explanation, a cited path or line that is not in the repo;
- a one-pager link to no one-pager, or with no link back;
- a `p.review` link to no review or with no link back, a `data-state` that disagrees with the review,
  and a status of In review or later while a linked review is not `applied`.

Correct each problem and run the two commands again until exit code 0. `check` does not validate
Mermaid syntax: if you can, open the page in a browser and look for red boxes (errors) and red
glows (no explanation). A mock-up `iframe` loads only in view, so scroll to each one before a
full-page screenshot.

Tell the user the path, the number of requirements and work items, the assumptions and the open
questions. The team commits the page, the index and `_assets/`.

### 7. Work items in the tracker

When the status is Approved, or when the user asks, offer the `tickets` skill. Make no issue
with no clear yes. It files the cards and writes each URL into `data-issue`.

### 8. Changes and status

For each change: set *Updated*, add a changelog row (date, author, change), then build and
check. Set `data-status` and the tag text together. If you did not run `build`, run
`npx @skillsaw/cli index prd`.

| `data-status` | Tag text | Meaning |
|---------------|----------|---------|
| `draft` | Draft | The author writes. Compliance TBD is permitted. |
| `in-review` | In review | Reviewers read. Compliance TBD is permitted. |
| `approved` | Approved | The requirements are fixed. No compliance row is TBD. |
| `building` | Building | One work item or more is in work. |
| `shipped` | Shipped | All work items are merged. The walkthrough link is necessary, unless `p.no-ui`. |
| `superseded` | Superseded | A newer PRD replaces this one. Link it under *Related*. |

When a work item starts or its pull request opens, add a changelog row ("WI-2 started on
`<branch>`", "WI-2 in review: PR #N") and add the pull request under *Related*.
