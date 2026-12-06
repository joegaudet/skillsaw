# PRD sections

Each PRD has these sections, with these ids, in this order. `check` enforces the list. Keep a
section that does not apply, and say why in one sentence. Copy the markup of each block from
[example.html](example.html). Diagrams: [diagrams.md](diagrams.md). Screens: [ui.md](ui.md).

## Config

| Key in `.skillsaw/config.json` | Default | Effect |
|-----|---------|--------|
| `prd.audiences` | none | With a list, `#customers` needs `data-customers`: `all`, or one-word names from the list. |
| `prd.regimes` | none | One `#compliance` row for each name, with the key in lower case and `-` for other characters (`ccpa-cpra`). With none, there is no `#compliance`, and `#security` names the personal data. |

## Header (`<header>`)

An `h1`, a `p.lead` of one or two sentences, and `dl.meta` with the cells `status` (`data-status`
and a `span.tag`), `owner` (who approves), `created` and `updated` (`YYYY-MM-DD`), `one-pager` (a
relative link or `None`) and `related` (ADRs, issues, pull requests, or `None`; each ADR that
names this PRD).

## Sections

| # | Section (`id`) | Contents |
|---|----------------|----------|
| 1 | Summary (`#summary`) | One paragraph: problem, change, number of requirements, the most risk. Write it last. |
| 1b | Glossary (`#glossary`) | `dl.glossary`: a `dt` and a one-sentence `dd` for each term that a reviewer can read in two ways, before the PRD uses it. One term or more. |
| 2 | Problem and context (`#problem`) | What is wrong today, for whom, with evidence (numbers, support requests, quotes). |
| 3 | Goals and non-goals (`#goals`, `h3#goals-in`, `h3#goals-out`) | Goals are results, with a number where possible. A non-goal is a thing that a reader expects but that this PRD does not do. |
| 3b | Customers (`#customers`) | `ul.customers`: who the change is for, and what changes for each group. |
| 3c | Internal stakeholders (`#stakeholders`) | Names and roles of the persons who review the PRD or get a change from it, or `None`. Not empty. |
| 4 | Users and scenarios (`#users`) | The roles, and two or three important scenarios with one error case. |
| 5 | Current state (`#current-state`, `<h2 data-state="current">`) | Standard only. How the feature works today. Each statement cites `<code class="path">path:line</code>` or a diagram `paths` entry. |
| 5b | Landscape and constraints (`#landscape`) | Greenfield only. The connected systems, prior art in the market, hard limits (compliance, data location, dates, budget). Citations are optional, but `check` verifies them. |
| 6 | Proposed state (`#proposed`, `<h2 data-state="proposed">`) | What changes, with diff diagrams. A life cycle gets a `stateDiagram-v2`. Greenfield: *Proposed design*, with no `data-state`. |
| 7 | User interface and prior art (`#ui`) | [ui.md](ui.md) |
| 8 | Requirements (`#requirements`) | `article.req` cards: `FR-n` (functional) and `NFR-n` (performance, scale, accessibility, cost, retention). One `FR` or more. |
| 9 | Data model and API changes (`#data-api`) | See below. |
| 10 | Security and permissions (`#security`) | Who can see or change what, the scope of new data, user input into exports or search, new data flows to other parties. |
| 11 | Privacy and compliance (`#compliance`) | Only with `prd.regimes`. See below. |
| 12 | Observability and success metrics (`#observability`) | Log lines, monitors and product metrics, with targets. |
| 13 | Rollout and migration (`#rollout`) | The flag, the backfill, the deploy order and the way back, from the release steps of the one-pager. |
| 14 | Work items (`#work-items`) | See below. |
| 14b | Future work and research (`#future-work`) | See below. |
| 15 | Alternatives considered (`#alternatives`) | One card for each question with more than one good answer. Product decisions first. |
| 16 | Risks (`#risks`) | A table: risk, likelihood, impact, mitigation. |
| 17 | Open questions (`#open-questions`) | Each question, who answers it, the date. An empty list says "None". |
| 18 | Interview record (`#interview`) | `table.interview`: question, answer, source (`skillsaw-interviews.md`, section 5). One row or more. |
| 19 | Changelog (`#changelog`) | One row for each change: date (`YYYY-MM-DD`), author, change. The index shows the newest row. |

## Requirements

Each requirement (`span.req-id`) has `ul.ac` with one acceptance criterion or more in Gherkin:
**Given**, **When**, **Then**, and **And** or **But**. Each keyword is in a `<b>`, and each step
ends with `<br>`. These criteria become the first tests.

## Data model and API (`#data-api`)

| `div` | Contents |
|-------|----------|
| `div.data-model` (`h3#data-model`) | An `erDiagram` figure, or `<p class="no-change">` with the reason. Then the migrations and backfills. |
| `div.api` (`h3#api`) | One `details.endpoint` card for each added, changed or removed HTTP endpoint, library function or CLI command, or `<p class="no-change">`. With a card, `figure.uml[data-layer="backend"]` (a class diagram) is necessary. |
| `div.frontend` (`h3#frontend`) | `figure.uml[data-layer="frontend"]`, a class diagram. Necessary unless `#ui` has `p.no-ui`. |

| Piece | Rule |
|-------|------|
| `data-change` | `added`, `changed` or `removed` |
| `data-reqs` | One requirement or more |
| `data-kind` | Optional: `http` (default), `function` or `command` |
| `span.method`, `code.route` | HTTP only: `GET`, `POST`, `PUT`, `PATCH` or `DELETE`; a path that starts with `/` |
| `code.signature` | Function or command only, in place of the method and route |
| `span.purpose`, `div.semantics` | Necessary, with text |
| `pre.request`, `pre.response` | In `div.exchange`. Necessary for `added` and `changed`; `changed` marks its change with `<ins>` and `<del>`. A function: the call and the return value. A command: the command line and the output. |

## Privacy and compliance (`#compliance`)

The personal or sensitive data that the feature touches, where it is stored, and who gets it.
Then one `tr[data-regime]` row for each regime: name, `span.tag`, reason. `data-applies` is
`yes` (link the requirement that handles it), `no` or `tbd` (only in Draft or In review).

## Work items (`#work-items`)

Each `article.work` card (`span.work-id`) is one pull request that a person can review. The cards
follow the release steps of the one-pager (`ol.steps` in its `#release`). The runtime draws a
Gantt chart of the cards in `figure.work-graph`.

| Attribute | Rule |
|-----------|------|
| `id` | `WI-n` |
| `data-reqs` | One requirement or more. With the future work, the cards cover each requirement. |
| `data-depends` | Ids of other work items, or empty. No cycle. |
| `data-estimate` | A number (points): the median of the difficulty |
| `data-estimate-min`, `data-estimate-max` | Optional, together: the 10th and the 90th percentile of the difficulty, in points. The minimum is not over the median, and the median is not over the maximum. The story stick of Kiln draws the range. |
| `data-state` | Optional: `triage`, `backlog`, `todo`, `started`, `review`, `done`, `in-release`, `live` or `canceled` |
| `data-team` | The team that does the work |
| `data-issue` | Empty, or the https URL of the issue |

## Future work (`#future-work`)

Spikes and stretch goals, each an `article.future` (`FW-n`, `span.future-id`), separate from the work items.
`data-kind` is `spike` or `stretch`. A spike needs `data-timebox` (`5d`, `2w`) and `p.decides`.
`data-reqs` and `data-depends` are optional. With no future work, say so in one sentence and
remove the card.

## Alternatives considered (`#alternatives`)

Each `article.decision` card has `span.decision-id`, why it was a choice, and `div.table-wrap`.

| Piece | Rule |
|-------|------|
| `id`, `data-kind` | `DEC-n`; `product` or `technical` |
| `table.options` | Two options or more: name, cost, verdict |
| `tr.chosen` | Exactly one. It links the place in this page that uses it (`href="#…"`). |
| `tr.do-nothing` | Necessary for `product`. Not permitted for `technical`. |
| `p.revisit` | Necessary |
| `p.adr` | Optional. `adr new --prd <dir> --decision DEC-n` writes it. |
