---
name: feature-one-pager
description: Plan one feature as an interactive HTML one-pager in the livery of the repo, with clickable UI mock-ups, release steps and rollback; it comes before the PRD. Use before the build of a feature starts, when the user asks for a plan, a one-pager, a feature brief or UI examples for a feature.
---

# Feature one-pager

A one-pager is the high-level plan of one feature: one HTML page,
`docs/one-pagers/<date>-<slug>/index.html`, with interactive mock-ups in `ui/`. It comes
before the PRD, which the `prd` skill writes from it. The user must approve it before the
build starts.

After the approval, the one-pager is the hub and the living summary of the feature. Keep it
current while the build goes on: the status, the state of each release step, and the links.

**No open decision.** The one-pager has no open decision. Put an open decision into the open
questions of the PRD, or into an ADR (the `adr` skill). The one-pager states only what the team
decided.

**Progressive disclosure.** Show a small amount first, and let the reader open the detail. Each
section has its `h2`, then one summary sentence, then a fold (`details.more`) that holds the
detail. The summary of the fold names what is inside, for example "Show 3 more risks". The page
prints on 2 Letter pages or fewer, so keep the visible text short.

**Language and rules.** Write in ASD-STE100 (`simplified-technical-english.md`). Find each named rule in `.claude/rules/`, `.agents/rules/` or `${CLAUDE_PLUGIN_ROOT}/rules/`, in that order.

**Design system.** Before each mock-up, do the design system procedure of `skillsaw-interviews.md` (section 10).

**Publish.** After each `new` or `build`, do the publish procedure of `skillsaw-interviews.md` (section 9).

## Rules of this skill

This skill is a planning mode.

1. Read the code. Do not change it. Write only `index.html`, the pages in `ui/` and the index
   of the CLI. The livery procedure and the folder check can also write
   `.skillsaw/config.json` and the ignore file of the formatter.
2. Write no product code, no migration and no test until the status is `approved`.
3. If the agent has a plan mode, work in it. If the plan mode stops the CLI, give the plan as
   text first, and write the page when the mode ends.
4. Use only facts from the code, the linked documents and the user. Record each assumption in
   the interview record.

## Procedure

### 1. Read

1. Read the request, and the issue or draft PR that it links.
2. Read the code that the feature touches: models, routes, screens and tests.
3. Do the livery procedure and the folder check of `skillsaw-interviews.md` (sections 6 and 7).
4. If `docs/one-pagers/` has a one-pager of the same feature, change it. Do not make a second.

### 2. Interview

Do the interview as `skillsaw-interviews.md` says, with `reference/interview.md`. The answers
decide the optional parts: UI examples and the count of slices, a feature flag and the
rollback of each step, migrations and infrastructure changes.

### 3. Make the page

```sh
npx @skillsaw/cli one-pager new <slug> --title "<title>" --owner "<owner>" [--epic <url> | --project <url>]
```

The page starts with status `draft`. The key `docs.one-pager` of `.skillsaw/config.json` can
change the folder.

For an epic or a project of the issue tracker:

1. Do the tracker procedure of `skillsaw-interviews.md` (section 8) first.
2. Use `--epic <url>` or `--project <url>`. The command adds the header cell
   `dd[data-meta="tracker"]`.
3. After a yes from the user, add the link of the one-pager to the epic or project with the
   tracker tool. Get the link with `npx @skillsaw/cli tracker url docs/one-pagers/<date>-<slug>`.
   With no tool, give the user the link to paste.

To add a target to a one-pager that exists, add this cell after the _Draft PR_ cell, then
build and check:

```html
<div><dt>Project</dt><dd data-meta="tracker" data-tracker="project"><a href="https://…">https://…</a></dd></div>
```

[reference/page.md](reference/page.md) gives the markup of each section. The skeleton that
`new` writes has the current markup: follow it.

### 4. Write the sections

Replace each placeholder and remove each `todo` class. Do not remove or move a section.

| Section | Contents |
|---|---|
| Header | Title, the TL;DR (`p.lead`: one sentence, in `.tldr` beside one `img.shot`), status, owner, updated date, PRD link, draft PR link. |
| `#change` | Summary: two or three sentences, 2 to 6 key ideas (`ul.concepts-list`), and a fold with what is not in scope. |
| `#examples` | Optional. How it works: one `article.slice` for each slice that changes a screen, stacked in delivery order. |
| `#codebase` | One sentence with the main folder in `<code>`, and a link to the paths in the PRD. |
| `#release` | The release steps as a horizontal stepper, each with its state, what ships and its rollback. Then the point of no rollback. |
| `#interface` | One sentence: the screens, components, endpoints or commands that change. |
| `#risks` | The top three risks and what decreases each, then a fold with the others. |
| `#migrations` | One sentence: the migrations, and the one that cannot go back. |
| `#infrastructure` | One sentence: jobs, flags, alarms, services and cost. |
| `#interview` | One sentence ("N questions made this plan."), then the table in a closed fold. |
| `#changelog` | Date, author, change. An agent row has the owner name with "(agent)" (`skillsaw-interviews.md`, section 5). |

Before the PRD exists, a thin section can hold its detail in a fold. When the PRD exists,
replace the fold with a link to the section of the PRD.

A section that does not apply stays, with one explicit sentence, for example "This feature
has no migration."

The release steps are the work items of the build, in order. Make each step a slice that can
ship alone. Give each step `data-state`: `planned` (⏳), `building` (🛠️) or `shipped` (✅), with
the same emoji in its `.dot`. Change the state when the step changes.

### 5. Write How it works

Do this step when the feature changes an interface. [reference/ui.md](reference/ui.md) gives
the method. For each slice that changes a screen, make the mock-up:

```sh
npx @skillsaw/cli one-pager ui docs/one-pagers/<date>-<slug> <name> --title "<what the page shows>"
```

Then add one `article.slice[data-slice="<name>"]` to `#examples`, in delivery order:

- A `p.caption.viewer-say` with the name of the slice and a pill with its release step.
- A screen picture (`img.shot`) with numbered pins, and an `ol` with one step for each pin.
  An `iframe` with `src="ui/<name>.html"` can replace the picture.
- A `p.slice-links` with the link to `ui/<name>.html`, and chips to the requirements of the PRD.
- Optional: a fold with a worked example.

A slice with no screen gets no article. Say in the summary sentence of the section which steps
have no screen. For two to four designs of one screen, use the tab form of `reference/ui.md`.
Then offer a design review in the interview (`design-review --from-one-pager`). Do not start
one with no yes.

If no interface changes, the page has no `#examples`. Put `data-ui="none"` on
`section#interface` with a sentence that says so.

### 6. Build and check

```sh
npx @skillsaw/cli one-pager build docs/one-pagers/<date>-<slug>
npx @skillsaw/cli one-pager check docs/one-pagers/<date>-<slug>
```

Correct each problem that `check` prints, and run the two commands again until `check` exits
with 0.

If the agent has a browser tool, open the page. Make sure that each slice shows its picture or
mock-up, that each `ui/` link opens, and that each step of the stepper shows its detail. Print
the page to PDF: it must be 2 Letter pages or fewer. Scroll to each `iframe` before a screenshot: it loads only in view.
With no browser tool, tell the user that nobody opened the page.

### 7. Review and approval

1. Set `data-status="in-review"` and the tag text "In review". Add a changelog row. Build.
2. Give the user the path and a summary of five lines or fewer: the change, the count of
   steps, the point of no rollback, and the assumptions.
3. Stop. Wait for the user.
4. For each change that the user asks for: change the page, add a changelog row, build and
   check.
5. Only when the user approves in words, set `approved`, add a changelog row and build. The
   build can then start with step 1 of the release logistics.
6. If the page has a tracker cell, offer tickets for the release steps (the `tickets`
   skill). File no ticket with no yes.

## Statuses

The tag text is the status in words, for example "In review".

| Status       | Meaning                                                       |
| ------------ | ------------------------------------------------------------- |
| `draft`      | The agent writes the page.                                    |
| `in-review`  | The user reads the page. No build work.                       |
| `approved`   | The user approved the plan. The build can start.              |
| `building`   | One release step or more is in work.                          |
| `shipped`    | The last step is in production.                               |
| `superseded` | A newer one-pager replaces this page. Link it in the summary. |

## The PRD

The `prd` skill makes the PRD from the approved one-pager:

```sh
npx @skillsaw/cli prd new <slug> --title "<title>" --owner "<owner>" --one-pager docs/one-pagers/<date>-<slug>
```

- The command links the two pages: `dd[data-meta="one-pager"]` in the PRD, and a relative
  link in the PRD cell (`dd[data-meta="prd"]`, "None" before) of the one-pager. Do not edit
  that cell by hand.
- If the one-pager is not approved, `prd new` prints a notice, and the PRD stays Draft until
  the user approves the one-pager.
- `one-pager check` fails when the two links do not match.

Put low-level requirements into the PRD only.
