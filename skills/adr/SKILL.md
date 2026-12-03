---
name: adr
description: Write an architecture decision record (ADR) as one interactive HTML page in the livery of the repo, with context from the code, decision drivers, two options or more with their advantages and disadvantages, a driver and option matrix, the decision, its consequences and how the team confirms it. Use when the user asks for an ADR, an architecture decision, a technical decision record, "write why we chose X", or a comparison of architecture options before the build.
---

# ADR

An ADR records one architecture decision: the problem, the options, the choice and the reason.
It is one HTML page in the host repo, `docs/adr/NNNN-slug/index.html`. The team commits it with
the code. Code comments and other documents cite it by its number, `ADR-0001`.

- The HTML is the source of truth. You edit the page, then the CLI builds and checks it.
- `docs/adr/index.html` lists all ADRs. The CLI writes it. Do not edit it.
- `docs/adr/_assets/` has Mermaid for the diagrams of all ADRs. The CLI writes it. The team
  commits it one time.

**Language.** Write all text that this skill makes in ASD-STE100 Simplified Technical English
(`simplified-technical-english.md`).

**Rules.** This skill names each rule by its file name. Find the file in `.claude/rules/`, then
`.agents/rules/`, then `${CLAUDE_PLUGIN_ROOT}/rules/` (the skillsaw plugin of Claude Code).

| File | Contents |
|------|----------|
| [reference/interview.md](reference/interview.md) | The question bank of the interview |
| [reference/diagrams.md](reference/diagrams.md) | The markup contract of a diagram in an ADR |
| [reference/example.html](reference/example.html) | A complete ADR for an invented product. Copy its patterns. |

The example has empty runtime blocks, and it cites paths and links pages of an invented repo. If
you copy it into your repo, `check` reports those paths and links.

A page with empty runtime blocks (`<!-- skillsaw:style --><!-- /skillsaw:style -->` and
`<!-- skillsaw:script --><!-- /skillsaw:script -->`) is a valid source. `adr new` writes such a
page, and `build` fills the blocks.

## An ADR is not a PRD

| | PRD (`prd` skill) | ADR (this skill) |
|---|---|---|
| Question | What do we build, for whom, and how do we know that it works? | Which option did we choose for one architecture problem, and why? |
| Scope | One feature: requirements, screens, work items | One decision. Two decisions are two ADRs. |
| Type of decision | Product design and implementation | Architecture: runtimes, storage, boundaries, protocols, libraries |
| Status | Draft, In review, Approved, Building, Shipped, Superseded | Proposed, then Accepted or Rejected. Later Deprecated or Superseded. |
| Link | Lists its ADRs in `dd[data-meta="related"]` (*Related*) | Links its PRD in `dd[data-meta="prd"]` (*PRD*), or says None |

If the decision is about product design, tell the user and recommend the `prd` skill.

## Procedure

### 1. Read

1. Read the request of the user and the documents that it links.
2. Read `docs/adr/index.html`, or the folder names in `docs/adr/`. Read each ADR that is near
   the decision. If an ADR covers the decision, supersede it (step 6). Do not write a second one.
3. Read the code that the decision touches. Collect `path:line` references for the context.
4. Read `.skillsaw/config.json`. The keys `docs.adr` and `docs.prd` can change the folders.
5. Do the livery procedure and the folder check of `skillsaw-interviews.md` (sections 6 and 7).

### 2. Interview

Do the interview as `skillsaw-interviews.md` says. The question bank is `reference/interview.md`.
Read first, then ask only the gaps, in rounds.
One decision is a medium task: 4 to 10 questions. Keep each question, each answer and each
assumption for the interview record of the page.

### 3. Make the page

```sh
npx @skillsaw/cli adr new <slug> --title "<Decision>" --owner "<Deciders>" [--prd docs/prd/<dir> [--decision DEC-n]] [--epic <url> | --project <url>]
```

The command gives the ADR the next number, writes the page from the template, adds it to the
index and prints the path. The title states the decision in a few words, for example "Export
Jobs Run on the Job Queue".

The new page is small: its runtime blocks are empty until the build. Read it and edit it in one
piece, then run `build` (step 5). After the build the page has the styles and the script in
it. For a later change, edit only the part between `<header>` and `<p class="foot">`, then run
`build` again.

Use `--prd` when the ADR is for a PRD. The command puts the link to the PRD into the *PRD* cell
of the ADR. It also writes the link back: it adds this ADR to `dd[data-meta="related"]` of the
PRD and builds the PRD again. Do not edit that cell by hand. The link must go in the two
directions, and `adr check` fails if it does not.

Use `--decision DEC-n` with `--prd` when the ADR records a decision card of that PRD. The
command also writes the line `<p class="adr">Recorded in ADR-NNNN.</p>`, with the link, on that
card. Then make the PRD agree with the decision: set `tr.chosen` of the card to the option that
the ADR chooses, and add a changelog row to the PRD.

Use `--epic <url>` or `--project <url>` when the decision is for an epic or a project of the
issue tracker. Do the tracker procedure of `skillsaw-interviews.md` (section 8) first. The
command adds the optional header cell `dd[data-meta="tracker"]` with the link. Then link the
two directions: after a yes from the user, add the link of the ADR to the epic or the project
with the tool for the tracker. Get the link with `npx @skillsaw/cli tracker url <dir>`. With no
tool, give the user the link to paste. To add a target to an ADR that exists, add the cell by
hand after the *Related* cell, then build and check:

```html
<div><dt>Epic</dt><dd data-meta="tracker" data-tracker="epic"><a href="https://…">https://…</a></dd></div>
```

`data-tracker` is `epic` or `project`, and the `dt` text agrees. When the decision stops
tickets of the target, the `tickets` skill sets the relations.

### 4. Write the page

Replace each `{{…}}` placeholder. Keep the sections and their order.

| Section | Contents |
|---------|----------|
| `#context` | The problem and the forces on it, as facts. Cite code as `<code class="path">path:line</code>`. A diagram is good here: `figure.uml`, with the contract of [reference/diagrams.md](reference/diagrams.md). |
| `#drivers` | `ol.drivers`. Each `li` has an id `D-n`. Give a number where you can measure the driver. |
| `#options` | Two or more `article.option` with the ids `OPT-n`. Each has a sentence, `ul.pros` and `ul.cons`. Then `table.matrix`: one column for each option (`th[data-option]`), one row for each driver (`tr[data-driver]`), and `data-score` (`good`, `neutral` or `bad`) with a short reason in each cell. |
| `#decision` | `p.chosen[data-option="OPT-n"]`: the choice, the drivers that it is best on, and what it gives away. |
| `#consequences` | `ul.consequences`. Each `li` has `data-kind`: `good`, `bad` or `neutral`. |
| `#confirmation` | The test, lint rule, review check or metric that shows that the team obeys the decision. |
| `#interview` | The interview record: `table.interview` with one row for each question: the question, the answer and the source (User, Code, the name of a document, or Assumption). |
| `#changelog` | Rows of date, author and change. The author of a changelog row that an agent writes is the name of the owner with "(agent)" after it (`skillsaw-interviews.md`, section 5). |

A closed design review is evidence for an ADR. This skill starts no review of its own. When a
review covers the decision (the PRD card has `p.review`, or the user names one):

- Read its `review.json` and `responses.json`, or run `npx @skillsaw/cli review summary <dir>`.
- Link the review page in `dd[data-meta="related"]` of the ADR.
- Write the choice of the reviewers in `#decision`, with the counts, and say if the owner
  decided a split.
- Cite the review in the drivers or in the matrix where it gives the score, for example
  "4 of 5 reviewers chose OPT-2".

Rules for the text:

- Give facts: numbers, names and limits. Do not use words such as "robust" or "seamless".
- Name the thing: the module, the endpoint, the `path:line`, the command.
- Write one fact in each sentence. If a fact is not known, write "Unknown" and ask the user.
- Open each file that you cite. Do not cite from memory.

### 5. Build and check

```sh
npx @skillsaw/cli adr build docs/adr/<dir>/index.html
npx @skillsaw/cli adr check docs/adr/<dir>/index.html
```

`build` puts the livery, the styles and the script into the page, and writes the index again.
The page loads Mermaid from `docs/adr/_assets/mermaid.min.js`. `build` writes that file, with
its licence text, when it is missing or is of a different Mermaid version. `check` fails when
the file is missing. To send one ADR as one file (in a mail or a ticket), run
`adr build <file> --inline`: it also writes `index.inline.html`, a copy of approximately 3 MB
with Mermaid in it. Do not edit that copy and do not commit it: add `index.inline.html` to
`.gitignore`.

`check` prints `<path>: ok`, or `<path>: N problems` and one indented line for each problem,
with exit code 1. It finds:

- a placeholder, a runtime that is not current, an id that is there two times;
- a number that is not the number of the folder, a missing header cell, a bad status or date;
- a section that is missing, empty or not in order, and a missing interview record;
- fewer than two options, an option with no advantage or no disadvantage;
- a matrix with no row for a driver, no column for an option, or a cell with no score;
- a decision that names an option that is not there, a consequence with no kind;
- a diagram element with no explanation, a cited path or line that is not in the repo;
- a `reqs` entry in a diagram that is not a requirement id of the linked PRD;
- a superseded ADR with no link to the ADR that replaced it;
- a PRD link that points to no PRD, or a PRD that does not list this ADR under *Related*;
- a tracker cell with a kind that is not `epic` or `project`, or a link that is not http(s).

Correct each problem and run the two commands again, until `check` has exit code 0. `check`
cannot tell that Mermaid syntax is correct. Open the page in a browser if you can: a diagram
with an error shows a red box. An `iframe` loads only when it is in view, so scroll to each
frame before you make a screenshot of the full page.

Then tell the user the path of the page, the assumptions that you made, and the decision in one
sentence. The team commits the page, `docs/adr/index.html` and `docs/adr/_assets/` with the
code.

### 6. Status changes

| Change | What to do |
|--------|------------|
| Proposed to Accepted or Rejected | Set `data-status` and the text of the tag. Set *Updated*. Add a changelog row. |
| After Accepted | Do not write the decision again. Write a new ADR. Set the old one to `superseded`, with `by <a href="../NNNN-slug/index.html">ADR-NNNN</a>` in its status cell. Link the old ADR under *Related* of the new one. |
| Deprecated | The decision applies no longer and nothing replaces it. Say why in the changelog. |

After each status change, run `build` and `check` on the page. `build` writes the index again.
If you changed a page and did not run `build`, run `npx @skillsaw/cli index adr`.
