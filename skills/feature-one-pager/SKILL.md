---
name: feature-one-pager
description: Plan one feature as an interactive HTML one-pager in the livery of the repo, with clickable UI mock-ups, release steps and rollback; it comes before the PRD. Use before the build of a feature starts, when the user asks for a plan, a one-pager, a feature brief or UI examples for a feature.
---

# Feature one-pager

A feature one-pager is the high-level plan of one feature. It is one HTML page in the host repo,
`docs/one-pagers/<date>-<slug>/index.html`, with interactive UI mock-ups in `ui/` next to it.

- The one-pager is high level and comes first. The PRD is low level, and the `prd` skill writes
  it from the one-pager.
- The one-pager is the plan. The user must approve it before the build work starts.

## Rules of this skill

This skill is a planning mode. Obey these rules while it runs.

1. Read the code. Do not change it. Write only the files of the one-pager: `index.html`, the
   pages in `ui/`, and the index that the CLI writes. The livery procedure and the folder
   check can also write `.skillsaw/config.json` and the ignore file of the formatter.
2. Write no product code, no migration and no test until the status is `approved`.
3. If the agent has a plan mode (for example plan mode in Claude Code), work in it. If the plan
   mode stops the CLI commands, give the plan as text first, then write the page when the mode
   ends. The skill does not need a plan mode.
4. Use only facts from the code, the linked documents and the user. Record each assumption in
   the interview record.

**Language.** Write all text that this skill makes in ASD-STE100 Simplified Technical English
(`simplified-technical-english.md`).

**Rules.** This skill names each rule by its file name. Find the file in `.claude/rules/`, then
`.agents/rules/`, then `${CLAUDE_PLUGIN_ROOT}/rules/` (the skillsaw plugin of Claude Code).

## Procedure

### 1. Read

1. Read the request of the user, and the issue or the draft PR that it links.
2. Read the code that the feature touches: the models, the routes, the screens and the tests.
3. Do the livery procedure and the folder check of `skillsaw-interviews.md` (sections 6 and 7).
4. Look in `docs/one-pagers/` for a one-pager of the same feature. If one exists, change it. Do
   not make a second one.

### 2. Interview

Do the interview as `skillsaw-interviews.md` says. The question bank is `reference/interview.md`.
Read first, then ask only the gaps, in rounds.
The answers decide the optional parts of the page:

- UI examples or none, and how many delivery slices.
- A feature flag and the rollback of each step.
- Migrations and infrastructure changes.

### 3. Make the page

```sh
npx @skillsaw/cli one-pager new <slug> --title "<title>" --owner "<owner>" [--epic <url> | --project <url>]
```

The command writes `docs/one-pagers/<date>-<slug>/index.html` from the template, with status
`draft`, and adds it to the index. The key `docs.one-pager` of `.skillsaw/config.json` can
change the folder.

Use `--epic <url>` or `--project <url>` when the feature is for an epic or a project of the
issue tracker. Do the tracker procedure of `skillsaw-interviews.md` (section 8) first. The
command adds the optional header cell `dd[data-meta="tracker"]` with the link. Then link the
two directions: after a yes from the user, add the link of the one-pager to the epic or the
project with the tool for the tracker. Get the link with
`npx @skillsaw/cli tracker url docs/one-pagers/<date>-<slug>`. With no tool, give the user the
link to paste. To add a target to a one-pager that exists, add the cell by hand after the
*Draft PR* cell, then build and check:

```html
<div><dt>Project</dt><dd data-meta="tracker" data-tracker="project"><a href="https://…">https://…</a></dd></div>
```

Each placeholder has the class `todo`. [reference/page.md](reference/page.md) gives the
markup of each section. [reference/example/](reference/example/) is one complete page.

### 4. Write the sections

Replace each placeholder and remove each `todo` class. The skeleton is fixed. Do not remove or
move a section.

| Section | Contents |
|---------|----------|
| Header | Title, summary (`p.lead`), status, owner, date, PRD link, draft PR link. |
| 1. The change and its purpose (`#change`) | What changes, for whom and why. Then 2 to 6 numbered concept tiles. |
| UI examples (`#examples`), optional | One tab for each delivery slice that a user can see, in delivery order. Each tab has a mock-up page and an "under the hood" part. |
| 2. Parts of the codebase (`#codebase`) | Each area with its real paths in `<code>`. |
| 3. Release logistics (`#release`) | The ordered steps. For each step: what ships and how to roll back. Then the point after which there is no rollback. |
| 4. Interface components (`#interface`) | Each screen, component, endpoint or command that changes. |
| 5. Key risks (`#risks`) | Each risk, its effect and its mitigation. |
| 6. Migrations (`#migrations`) | Each schema or data migration, in order, and if it can go back. |
| 7. Infrastructure changes (`#infrastructure`) | Services, jobs, flags, variables, permissions and cost. |
| Interview record (`#interview`) | One row for each question: the question, its answer and its source (User, Code, the name of a document, or Assumption). |
| Changes (`#changelog`) | One row for each change of the page: date, author, change. The author of a row that an agent writes is the name of the owner with "(agent)" after it (`skillsaw-interviews.md`, section 5). |

A section that does not apply stays in the page. Say so in one explicit sentence, for example
"Nothing changes for end users." or "This feature has no migration."

The release logistics section is the plan of the build: its steps are the work items, in order.
Make each step a slice that can ship alone.

### 5. Write the UI examples

Do this step when the feature changes an interface. [reference/ui.md](reference/ui.md) gives the
method. For each delivery slice:

```sh
npx @skillsaw/cli one-pager ui docs/one-pagers/<date>-<slug> <name> --title "<what the page shows>"
```

Then add one tab and one panel for the page to `#examples`, in delivery order.

- A slice with no screen (for example a job that writes a file) gets no tab of its own. Show
  its result where a user sees it: a terminal, a folder or a file in a mock-up, in the tab of
  the slice that uses it. If no user sees it, describe it in `#release` only.
- One tab can cover two release steps. Put the steps into the label of the tab button:
  `<span class="pr">Steps 1 and 2</span>`.

To show two or more designs of one screen, put two `iframe` elements or more (up to four) in
the panel of that screen, each with a `title`. When a screen has two or more mock-ups, offer a
design review in the interview (the `design-review` skill, with `--from-one-pager`). Do not
start one with no yes from the user. The command adds `dd[data-meta="review"]` to the header of
the one-pager with the link to the review. The results go into the PRD later: the `prd` skill
reads each closed review that the one-pager links.

If no interface changes, the page has no `#examples` section. Put `data-ui="none"` on
`section#interface` and write the sentence that says so.

### 6. Build and check

```sh
npx @skillsaw/cli one-pager build docs/one-pagers/<date>-<slug>
npx @skillsaw/cli one-pager check docs/one-pagers/<date>-<slug>
```

`build` puts the livery and the runtime into the page and into each page in `ui/`, and updates
`docs/one-pagers/index.html`. `check` prints `<path>: ok`, or `<path>: N problems` and one indented line for each problem. Correct each problem and
run the two commands again, until `check` has exit code 0.

If the agent has a browser tool, open the page. Make sure that each tab shows its mock-up, and
that each control in a mock-up works. An `iframe` loads only when it is in view, so scroll to
each frame before you make a screenshot. If the agent has no browser tool, tell the user that
nobody opened the page.

### 7. Review and approval

1. Set the status to `in-review`: `data-status="in-review"` and the tag text "In review". Add a
   changelog row. Build again.
2. Give the user the path of the page and a summary of five lines or fewer: the change, the
   count of steps, the point of no rollback, and the assumptions.
3. Stop. Wait for the user.
4. When the user asks for a change, change the page, add a changelog row, then build and check.
5. When the user approves, set the status to `approved`, add a changelog row and build. The
   build work can then start, with step 1 of the release logistics.
6. When the page has a tracker cell, offer to cut the release steps into tickets in that epic
   or project with the `tickets` skill. When the feature gets a PRD, the `tickets` skill uses
   its work items instead. Do not file a ticket with no yes from the user.

Do not set `approved` without the words of the user.

## Statuses

| Status | Tag text | Meaning |
|--------|----------|---------|
| `draft` | Draft | The agent writes the page. |
| `in-review` | In review | The user reads the page. No build work. |
| `approved` | Approved | The user approved the plan. The build can start. |
| `building` | Building | One step or more of the release logistics is in work. |
| `shipped` | Shipped | The last step is in production. |
| `superseded` | Superseded | A newer one-pager replaces this page. Link to it in the summary. |

## The PRD

The header has a PRD cell, `dd[data-meta="prd"]`. It says "None" until a PRD links the page.
The `prd` skill makes the PRD from the approved one-pager:

```sh
npx @skillsaw/cli prd new <slug> --title "<title>" --owner "<owner>" --one-pager docs/one-pagers/<date>-<slug>
```

The command puts the link to the one-pager into the PRD (`dd[data-meta="one-pager"]`). It also
writes the link back: it puts a relative link to the PRD into the PRD cell of the one-pager and
builds the one-pager again. Do not edit that cell by hand. If the one-pager is not approved, `prd new` prints a notice, and
the PRD stays in the status Draft until the user approves the one-pager. `one-pager check` fails when the
cell has a link that points to no PRD, and when a PRD names the one-pager but the cell does not
link that PRD.

Do not write low-level requirements into the one-pager. Put them into the PRD.
