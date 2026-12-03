---
name: prd
description: Write a product requirements document (PRD) as one interactive HTML page in the livery of the repo, from the approved feature one-pager, with current and proposed state, FR and NFR requirements with Given/When/Then acceptance criteria, work items and Mermaid diagrams, for a change to code that exists or for a greenfield product. Use when the user asks for a PRD, a product spec, a feature spec, a requirements document, or "write what we will build".
---

# PRD

A PRD is the low-level specification of one feature: the behaviour, the requirements, the data,
the API and the work items. It is one HTML page in the host repo,
`docs/prd/YYYY-MM-DD-slug/index.html`. The team commits it with the code.

- The feature one-pager is high level and comes first. The PRD is low level and comes from it.
- The HTML is the source of truth. You edit the page, then the CLI builds and checks it.
- `docs/prd/index.html` lists all PRDs. The CLI writes it. Do not edit it.
- `docs/prd/_assets/` has Mermaid for the diagrams of all PRDs. The CLI writes it. The team
  commits it one time.

**Language.** Write all text that this skill makes in ASD-STE100 Simplified Technical English
(`simplified-technical-english.md`).

**Rules.** This skill names each rule by its file name. Find the file in `.claude/rules/`, then
`.agents/rules/`, then `${CLAUDE_PLUGIN_ROOT}/rules/` (the skillsaw plugin of Claude Code).

| File | Contents |
|------|----------|
| [reference/interview.md](reference/interview.md) | The question bank of the interview |
| [reference/sections.md](reference/sections.md) | The contents and the markup of each section |
| [reference/diagrams.md](reference/diagrams.md) | The markup contract of a diagram, and a Mermaid example for each diagram type |
| [reference/ui.md](reference/ui.md) | Screens as screenshots or mock-up pages, the walkthrough link, prior art |
| [reference/example.html](reference/example.html) | A complete PRD for an invented product. Copy its patterns. |
| [reference/example-mockup.html](reference/example-mockup.html) | The mock-up page that the example shows |

The example has empty runtime blocks, and it cites paths and links pages of an invented repo. If
you copy it into your repo, `check` reports those paths and links.

A page with empty runtime blocks (`<!-- skillsaw:style --><!-- /skillsaw:style -->` and
`<!-- skillsaw:script --><!-- /skillsaw:script -->`) is a valid source. `prd new` writes such a
page, and `build` fills the blocks.

## Two variants

| | Standard (default) | Greenfield (`--greenfield`) |
|---|---|---|
| Use for | A change to a thing that exists | A new product, service or module, with no code to describe as-is |
| Section 5 | **Current state** (`#current-state`): the behaviour of today. Each statement cites `path:line`. One citation or more is necessary. | **Landscape and constraints** (`#landscape`): the systems that the work connects to, prior art, hard limits. Citations are optional. |
| Section 6 | **Proposed state**, with Current / Proposed toggles and diff colours | **Proposed design**: diagrams with one state |
| Screens | Before and after | Proposed only |

All other sections are the same. The page has its variant in `<meta name="prd:kind">`, and
`check` applies the rules of that variant. If you start as greenfield and find that the work
changes existing behaviour, set the meta to `standard`. Then replace *Landscape* with a
*Current state* that cites the code.

## Procedure

Do the steps in this order.

### 1. Find the one-pager

1. Look in `docs/one-pagers/` (or the folder of `docs.one-pager` in `.skillsaw/config.json`)
   for the one-pager of the feature. Its status is `data-status` of `dd[data-meta="status"]`.
   An approved one-pager has `approved`, `building` or `shipped`.
2. If an approved one-pager exists, read all of it: the summary, the UI mock-ups in `ui/`, the
   release logistics (`#release`) and the interview record (`#interview`). It is the first source of the PRD.
3. If the one-pager exists but is not approved (`draft` or `in-review`), tell the user. Ask the
   first question of the question bank: wait for the approval (recommended), or continue. If
   the user tells you to continue, the PRD stays in the status Draft until the one-pager is
   approved, because the plan can still change. `prd new --one-pager` prints a notice for such
   a one-pager. Record the answer in the interview record.
4. If there is no one-pager, recommend the `feature-one-pager` skill first, and say why: the
   one-pager is the plan that the PRD gives the details of. The user can decline. Then continue
   with no one-pager, and record that in the interview record.

### 2. Read

1. Read `docs/prd/index.html`, or the folder names in `docs/prd/`. If a PRD covers the feature,
   change it. Do not make a second one.
2. Read the code that the feature touches. Standard: find how the feature works today.
   Greenfield: find each system that the work connects to. Collect `path:line` references.
3. Read `.skillsaw/config.json`: the `docs` folders, and the `prd` section
   ([reference/sections.md](reference/sections.md), *Config*).
4. Do the livery procedure and the folder check of `skillsaw-interviews.md` (sections 6 and 7).
5. Find prior art: how other products do the same job, and which UX standards apply. If the
   agent has a web search tool, use it and keep the URL of each source. If it has none, ask the
   user for the products and the links in the interview.

### 3. Interview

Do the interview as `skillsaw-interviews.md` says. The question bank is `reference/interview.md`.

- Do not ask a question that the one-pager, the code or the config answers. Tell the user the
  answer that you found, in one line, so that the user can correct it.
- Ask the gaps in rounds. A later question can change with an earlier answer.
- A PRD is a large task: 11 to 20 questions when there is no one-pager. With an approved
  one-pager, few questions remain.
- Keep each question, each answer and each assumption for the interview record of the page.
- Put each thing that stays open into *Open questions* of the page.
- If the feature touches personal or sensitive data, ask the privacy question of the bank. A
  repo has no compliance regime unless `prd.regimes` of `.skillsaw/config.json` names it. If
  the user names a regime, write it into `prd.regimes` before you run `prd new`: the page then
  gets the *Privacy and compliance* section.

### 4. Make the page

```sh
npx @skillsaw/cli prd new <slug> --title "<Name>" --owner "<Owner>" [--one-pager docs/one-pagers/<dir>] [--greenfield]
```

The command writes the page from the template and links the one-pager in
`dd[data-meta="one-pager"]` of the header. It adds the page to the index and prints the path.
With no `--one-pager`, the cell says None. The title is a short name ("Notebook Export Jobs"),
not a sentence. The command also prints two notices: the compliance regimes that it used, and
the status of a one-pager that is not approved.

The new page is small: its runtime blocks are empty until the build. Read it and edit it in
parts that you can read in one piece, then run `build` (step 6). After the build the page has
the styles and the script in it. For a later change, edit only the part between `<header>` and
`<p class="foot">`, then run `build` again.

With `--one-pager`, the command also writes the link back. It puts a relative link to the PRD
into `dd[data-meta="prd"]` of the one-pager and builds the one-pager again. Do not edit that
cell by hand. The link must go in the two directions: `prd check` and `one-pager check` fail
if one page does not link the other.

### 5. Write the page

Replace each `{{…}}` placeholder. [reference/sections.md](reference/sections.md) gives the rules
of each section. The most important rules:

- **Start from the one-pager.** Take the problem, the users, the scope and the risks from it. Do not write them in a different way. Add the details that the one-pager does not have.
- **Define the terms.** The *Glossary* defines each term that a reviewer can read in two ways.
- **Keep each section, in its order.** If a section does not apply, say so in one sentence with
  the reason.
- **Cite the code.** In *Current state*, each statement about today cites
  `<code class="path">path:line</code>`. Open each file that you cite.
- **Show the difference.** A diagram that exists today and after the change has a `current`
  source and a `proposed` source, with changed nodes marked `:::added`, `:::changed` or
  `:::removed`.
- **Explain each diagram element.** Each node, class, state, entity, participant and message has
  an entry in `uml-details` ([reference/diagrams.md](reference/diagrams.md)).
- **Show the screens.** Each screen that changes shows a screenshot or a mock-up page, before
  and after ([reference/ui.md](reference/ui.md)). Use the `ui/` pages of the one-pager as the
  mock-ups. A change with no screen has one `p.no-ui` line.
- **Make each requirement a test.** `FR-n` and `NFR-n`, each with one acceptance criterion or
  more in Gherkin: Given, When, Then, with And and But, one step on each line.
- **Make the work items the plan.** Each `WI-n` card is one pull request that a person can
  review. Together the cards cover each requirement. They follow the release steps of the
  one-pager (`ol.steps` in its `#release`).
- **Describe the API that changes.** An HTTP endpoint, a library function or a CLI command each
  get one card in the API subsection ([reference/sections.md](reference/sections.md), section 9).
- **Decide compliance.** One row for each regime of the config, with yes, no or tbd and the
  reason. TBD is permitted only in the status Draft or In review. With no regime in the
  config, the page has no compliance section: `#security` says which personal data the feature
  touches.
- **Record the decisions.** *Alternatives considered* has one card for each question that had
  more than one good answer. See "A decision that needs an ADR" below.
- **Fill the interview record.** `#interview` has one row for each question: the question, the
  answer and the source (User, Code, the name of a document, or Assumption).
- **Name the author.** The author of a changelog row that an agent writes is the name of the
  owner with "(agent)" after it (`skillsaw-interviews.md`, section 5).

#### A decision that needs an ADR

A technical decision needs an ADR when it chooses a runtime, a store, a boundary between
modules or services, a protocol or a library, or when it is expensive to go back from. A
decision about names, layout or one function does not need one.

The user chooses the option in the interview of the ADR, so do the ADR before you continue
with the parts of the PRD that depend on the decision:

1. Write the decision card (`DEC-n`) with its options. Mark the option that you recommend as
   `tr.chosen`.
2. Build the PRD (step 6), so that the page is on the disk with the card.
3. Stop the PRD work and do the `adr` skill, with
   `adr new <slug> … --prd docs/prd/<dir> --decision DEC-n`. The command lists the ADR under
   *Related* of the PRD and writes the `p.adr` line on the card. Do not write the two by hand.
4. Go back to the PRD. If the ADR chose a different option, move `tr.chosen` and change the
   sections that depend on it. Add a changelog row. Then continue.

#### A decision or a screen for a design review

When a decision card has two or more real options, or a screen has two or more designs, offer
a design review in the interview (the `design-review` skill). Do not start a review with no yes
from the user. The user chooses which cards and screens go into it.

1. Write the cards with their options. Mark the option that you recommend as `tr.chosen`: the
   card still needs one chosen option.
2. Build the PRD, then do the `design-review` skill with
   `review new <slug> … --from-prd docs/prd/<dir> --decisions DEC-1,DEC-3`. The command writes
   `<p class="review" data-state="in-review">In review: <a …>…</a>.</p>` on each card. Do not
   write the line by hand.
3. The PRD stays in the status Draft until each linked review is closed and applied:
   `prd check` refuses In review, Approved, Building and Shipped while a linked review is not
   `applied`.
4. After the close, apply the results as the `design-review` skill says (procedure A, step 11):
   the chosen option and its reason on each card, one interview row for each result with the
   source "Review" and the link, and `data-state="applied"` on the line. The user approves the
   edits. For a split, the owner decides in the question UI, and the card gets the decision and
   the reason.

If the one-pager links a design review (`dd[data-meta="review"]`), read the closed review and
its `responses.json`. Use its results in the cards and screens of the PRD, with the source
"Review" in the interview record.

Rules for the text:

- Give facts: numbers, names and limits. Do not use words such as "robust" or "seamless".
- Name the thing: the model, the endpoint, the `path:line`, the flag, the command.
- Write one fact in each sentence, in the present tense for behaviour ("The API refuses…").
- Do not write a sentence that only introduces a section.
- If a fact is not known, write "Unknown" and add it to *Open questions*.

### 6. Build and check

```sh
npx @skillsaw/cli prd build docs/prd/<dir>/index.html
npx @skillsaw/cli prd check docs/prd/<dir>/index.html
```

`build` puts the livery, the styles and the script into the page, and writes the index again.
The page loads Mermaid from `docs/prd/_assets/mermaid.min.js`. `build` writes that file, with
its licence text, when it is missing or is of a different Mermaid version. `check` fails when
the file is missing. To send one PRD as one file (in a mail or a ticket), run
`prd build <file> --inline`: it also writes `index.inline.html`, a copy of approximately 3 MB
with Mermaid in it. Do not edit that copy and do not commit it: add `index.inline.html` to
`.gitignore`.

`check` prints `<path>: ok`, or `<path>: N problems` and one indented line for each problem,
with exit code 1.
[reference/sections.md](reference/sections.md) lists what it finds for each section. It also
finds:

- a placeholder, a runtime that is not current, an id that is there two times;
- a diagram element with no explanation, a cited path or line that is not in the repo;
- a one-pager link that points to no one-pager, or a one-pager that does not link this PRD;
- a `p.review` link that points to no design review, a review that does not name this PRD, a
  review that names this PRD but has no link, a `data-state` that does not agree with the
  review, and a status of In review or later while a linked review is not applied.

Correct each problem and run the two commands again, until `check` has exit code 0. `check`
cannot tell that Mermaid syntax is correct. Open the page in a browser if you can, and look at
each diagram: a diagram with an error shows a red box, and an element with no explanation has a
red glow. An `iframe` of a mock-up loads only when it is in view, so scroll to each frame
before you make a screenshot of the full page.

Then tell the user the path of the page, the number of requirements and work items, the
assumptions that you made and the open questions. The team commits the page,
`docs/prd/index.html` and `docs/prd/_assets/` with the code.

### 7. Work items in the tracker

When the status is Approved, or when the user asks, offer to make the work items in the issue
tracker of the team. Do not make an issue with no clear yes from the user.

1. If the agent has a tool for the tracker, use it. If it has none, give the user the title and
   the text of each issue to paste, in dependency order.
2. Make the items in dependency order. Each issue gets the title of the card, its scope, the
   requirements that it covers, and the path of the PRD.
3. Write the https URL of each issue into `data-issue` of its card. Skip a card that has one.
4. Add a changelog row, then build and check.

### 8. Changes and status

For each change: set *Updated*, add a changelog row (date, author, change), then build and
check.

| `data-status` | Tag text | Meaning |
|---------------|----------|---------|
| `draft` | Draft | The author writes. TBD in compliance is permitted. A PRD whose one-pager is not approved stays here. |
| `in-review` | In review | Reviewers read. TBD in compliance is permitted. |
| `approved` | Approved | The requirements are fixed. No compliance row is TBD. |
| `building` | Building | One work item or more is in work. |
| `shipped` | Shipped | All work items are merged. The walkthrough link is necessary, unless the page has `p.no-ui`. |
| `superseded` | Superseded | A newer PRD replaces this one. Link it under *Related*. |

The walkthrough link can be empty in each status before Shipped: a walkthrough has real
screenshots, and the feature is not built before then. A link is permitted at any time.

Set `data-status` and the text of the tag together. After each status change, run `build` and
`check` on the page. `build` writes the index again. If you changed a page and did not run
`build`, run `npx @skillsaw/cli index prd`.

When work on an item starts or a pull request opens, add a changelog row ("WI-2 started on
`<branch>`", "WI-2 in review: PR #N") and add the pull request under *Related*.
