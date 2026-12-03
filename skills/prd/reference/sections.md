# PRD sections

Each PRD has these sections, with these ids, in this order. `check` enforces the list. Keep a
section that does not apply, and say why in one sentence. A greenfield PRD has *Landscape and
constraints* in place of *Current state* (5b), and its *Proposed design* has one state.

The question bank for the interview is [interview.md](interview.md). Diagrams are in
[diagrams.md](diagrams.md). Screens are in [ui.md](ui.md).

## Config

`.skillsaw/config.json` can have a `prd` section:

```json
{ "prd": { "audiences": ["solo", "team", "enterprise"], "regimes": ["GDPR", "SOC 2"] } }
```

| Key | Default | Effect |
|-----|---------|--------|
| `prd.audiences` | none | With no list, `#customers` is free text. With a list, the section needs `data-customers`: `all`, or names from the list with a space between them. Each name is one word. |
| `prd.regimes` | none | The compliance regimes that apply to the repo, for example `["HIPAA", "CCPA/CPRA", "GDPR"]`. `#compliance` has one row for each name. The key of a row is the name in lower case with `-` for other characters (`ccpa-cpra`, `soc-2`). With no list or an empty list, the section is optional and `prd new` leaves it out. `prd new` prints the regimes that it used. |

## Header (`<header>`)

The title (`h1`), a lead of one or two sentences (`p.lead`, which the index shows), and the
cells of `dl.meta`:

| Cell | Contents |
|------|----------|
| `data-meta="status"` | `data-status` and a `span.tag` with the same status as text |
| `data-meta="owner"` | The person who owns and approves the PRD |
| `data-meta="created"`, `data-meta="updated"` | `YYYY-MM-DD` |
| `data-meta="one-pager"` | A relative link to the feature one-pager, or `None`. `check` fails when the link points to no one-pager, or when the one-pager does not link this PRD. |
| `data-meta="related"` | Links to ADRs, issues and pull requests, or `None`. An ADR that names this PRD must be here. |

## 1. Summary (`#summary`)

One paragraph: the problem, the change, the number of requirements, and the part with the most
risk. Write it last.

## 1b. Glossary (`#glossary`)

Define each term that a reviewer can read in two ways, before the PRD uses it. One `dt` and `dd`
pair for each term in `dl.glossary`. Each definition is one sentence that names the model, field
or screen. `check` fails on a glossary with no term, or a term with no definition.

```html
<dl class="glossary">
  <div><dt>Export job</dt><dd>One row of <code>ExportJob</code>: one request to make one PDF.</dd></div>
</dl>
```

## 2. Problem and context (`#problem`)

What is wrong today, for whom, with evidence: numbers, support requests, what users said. Take
it from the one-pager and add the numbers that the one-pager does not have.

## 3. Goals and non-goals (`#goals`, with `h3#goals-in` and `h3#goals-out`)

Goals are results, with a number where you can measure one. A non-goal is a thing that a reader
can expect, but that this PRD does not do.

## 3b. Customers (`#customers`)

Who the change is for, and what changes for each group. See *Config* for `data-customers`.

```html
<ul class="customers" data-customers="team enterprise">
  <li>Teams with long notebooks: the export completes.</li>
</ul>
```

## 3c. Internal stakeholders (`#stakeholders`)

The names and roles of the persons who must review the PRD or who get a change from it, or
`None`. `check` fails on an empty section.

## 4. Users and scenarios (`#users`)

The roles that use the feature, and the two or three scenarios that are important, with one
error case. A use-case flowchart is good here.

## 5. Current state (`#current-state`, `<h2 data-state="current">`)

How the feature works today, from the code. Each statement cites
`<code class="path">path:line</code>` or a `paths` entry of a diagram. `check` needs one
citation or more, and verifies that each path and line is in the repo. A sequence diagram or a
flowchart of the flow of today is good here.

## 5b. Landscape and constraints (`#landscape`, greenfield only)

The systems that the new work connects to, prior art in the market, and the hard limits
(compliance, data location, dates, budget). Cite each connection point. Citations are optional
here, but `check` verifies the ones that are there. A context diagram is good here.

## 6. Proposed state (`#proposed`, `<h2 data-state="proposed">`)

What changes. A diagram that exists today and after the change has a `current` source and a
`proposed` source. Mark changed nodes `:::added`, `:::changed` or `:::removed`. A status field
or a job with a life cycle gets a `stateDiagram-v2`. In a greenfield PRD the heading is
*Proposed design*, with no `data-state` and with diagrams of one state.

## 7. User interface and prior art (`#ui`)

[ui.md](ui.md) gives the markup. `check` fails on: no screen and no `p.no-ui`; a screen with no
id, title, `data-where` or proposed state; a standard screen with no before state and no
`data-new`; a greenfield screen with a before state; a screen state with no image and no
mock-up frame; an image with no alt text or a missing file; a frame with no title, a URL with a
scheme or a missing page; an unknown requirement in `data-reqs`; no walkthrough link, a bad one,
or an empty one in the status Shipped; no prior art; a prior-art card with no example, a kind other than
`competitor` or `standard`, or no source link.

## 8. Requirements (`#requirements`)

`FR-n` is a functional requirement. `NFR-n` is a non-functional requirement (performance,
scale, accessibility, cost, retention). One `FR` or more is necessary.

```html
<article class="req" id="FR-1">
  <h3><span class="req-id">FR-1</span>An export runs as a job</h3>
  <p>The export request makes an export job and returns its id.</p>
  <ul class="ac">
    <li><b>Given</b> a member who can read the notebook<br><b>When</b> the member starts an export<br><b>Then</b> the API answers with a job in the state <code>queued</code><br><b>And</b> the job goes to <code>ready</code><br></li>
  </ul>
</article>
```

Each acceptance criterion is Gherkin: it starts with **Given**, then **When**, then **Then**.
**And** and **But** add a step. Each step keyword is in a `<b>`, and each step ends with
`<br>`. These criteria become the first tests of the build.

## 9. Data model and API changes (`#data-api`)

Three subsections, each a `div`:

| `div` | Contents |
|-------|----------|
| `div.data-model` (`h3#data-model`) | An `erDiagram` figure, or `<p class="no-change">` with the reason. Each new or changed entity has a `why` in `uml-details`. Then the migrations and backfills. |
| `div.api` (`h3#api`) | One `details.endpoint` card for each added, changed or removed part of the API: an HTTP endpoint, a library function or a CLI command. If nothing changes, `<p class="no-change">`. With a card, a backend class diagram is necessary: `figure.uml[data-layer="backend"]`. |
| `div.frontend` (`h3#frontend`) | A frontend class diagram, `figure.uml[data-layer="frontend"]`. Necessary unless `#ui` has `p.no-ui`. |

Each class in a class diagram shows its members and methods. Each new or changed class has a
`why`.

```html
<details class="endpoint" id="api-1" data-change="added" data-reqs="FR-1">
  <summary><span class="method">POST</span><code class="route">/api/notebooks/{id}/exports/</code><span class="purpose">Start an export job</span></summary>
  <div class="semantics"><p>Who calls it and when, what it changes, permissions, errors, idempotency.</p></div>
  <div class="exchange">
    <div><div class="overline">Request</div><pre class="request"><code>…</code></pre></div>
    <div><div class="overline">Response</div><pre class="response"><code>…</code></pre></div>
  </div>
</details>
```

| Piece | Rule |
|-------|------|
| `data-change` | `added`, `changed` or `removed` |
| `data-reqs` | One requirement or more that needs the endpoint |
| `data-kind` | Optional: `http` (the default), `function` or `command` |
| `span.method` | HTTP only: `GET`, `POST`, `PUT`, `PATCH` or `DELETE` |
| `code.route` | HTTP only: the path. It starts with `/`. |
| `code.signature` | Function or command only: how a caller writes it. It replaces the method and the route. |
| `span.purpose`, `div.semantics` | Necessary, with text |
| `pre.request`, `pre.response` | Necessary for `added` and `changed`. A `changed` card marks its change with `<ins>` and `<del>`. For a function: the call and the value that it returns. For a command: the command line and its output. |

A library function and a CLI command use the same card, with `data-kind` and a signature:

```html
<details class="endpoint" id="api-2" data-kind="command" data-change="added" data-reqs="FR-3">
  <summary><code class="signature">notebook export &lt;id&gt; [--format pdf]</code><span class="purpose">Start an export from the terminal</span></summary>
  <div class="semantics"><p>Who runs it and when, what it changes, its exit codes and its errors.</p></div>
  <div class="exchange">
    <div><div class="overline">Command</div><pre class="request"><code>notebook export 42 --format pdf</code></pre></div>
    <div><div class="overline">Output</div><pre class="response"><code>Export 7 queued.</code></pre></div>
  </div>
</details>
```

## 10. Security and permissions (`#security`)

Who can see or change what, the access scope of new data, user input that goes to exports or
search, and new data flows to other parties.

## 11. Privacy and compliance (`#compliance`)

The personal or sensitive data that the feature touches, where it is stored, and who gets it.
Then one row for each regime of the config:

```html
<tr data-regime="gdpr" data-applies="yes"><td>GDPR</td><td><span class="tag">Yes</span></td>
  <td>The export file is a new copy of personal data. It is deleted after 7 days: <a href="#NFR-2">NFR-2</a>.</td></tr>
```

`data-applies` is `yes`, `no` or `tbd`. The third cell gives the reason. A regime that applies
links the requirement that handles it. `tbd` is permitted only in the status Draft or In review.

## 12. Observability and success metrics (`#observability`)

The log lines, the monitors and the product metrics that show that the feature works, with
their targets.

## 13. Rollout and migration (`#rollout`)

The flag, the backfill, the sequence of deploys and the way back. Take the release steps from
the one-pager. A gantt chart or a flowchart is good here.

## 14. Work items (`#work-items`)

Proposed issues for the tracker of the team. Each card is one pull request that a person can
review. The runtime makes a Gantt chart from the cards in `figure.work-graph`: one row for each
item, by team, with a bar as long as its points, after the items that it depends on.

```html
<figure class="work-graph" id="fig-work-items" data-title="Work item dependencies"></figure>
<article class="work" id="WI-2" data-depends="WI-1" data-reqs="FR-1 FR-2" data-estimate="3" data-team="Backend" data-issue="">
  <h3><span class="work-id">WI-2</span>Endpoints to start and read an export job</h3>
  <p>Scope: what is true when the item is closed, with the tests that prove it.</p>
</article>
```

| Attribute | Rule |
|-----------|------|
| `id` | `WI-n` |
| `data-reqs` | One requirement or more. Together, the work items and the future work cover each requirement. |
| `data-depends` | Ids of other work items, or empty. No cycle. |
| `data-estimate` | A number (points) |
| `data-team` | The team that does the work |
| `data-issue` | Empty, or the https URL of the issue in the tracker |

## 14b. Future work and research (`#future-work`)

Spikes and stretch goals. They are not work items.

```html
<article class="future" id="FW-1" data-kind="spike" data-timebox="3d" data-reqs="NFR-1">
  <h3><span class="future-id">FW-1</span>Can two workers render one notebook in parallel?</h3>
  <p>What it tries, on which data, and how you measure the result.</p>
  <p class="decides"><b>Decides:</b> the decision at its end, and who makes it.</p>
</article>
```

`data-kind` is `spike` or `stretch`. A spike needs `data-timebox` in days or weeks (`5d`, `2w`)
and a `p.decides`. `data-reqs` and `data-depends` are optional. If there is no future work, say
so in one sentence and remove the card.

## 15. Alternatives considered (`#alternatives`)

One card for each question that had more than one good answer. Product decisions come first,
then technical decisions.

```html
<article class="decision" id="DEC-1" data-kind="product" data-reqs="FR-2">
  <h3><span class="decision-id">DEC-1</span>How does the member get the file?</h3>
  <p>Why this was a choice.</p>
  <div class="table-wrap"><table class="options">
    <thead><tr><th>Option</th><th>Cost</th><th>Verdict</th></tr></thead>
    <tbody>
      <tr class="chosen"><td>Dialog with progress</td><td>5 points</td><td>Good for short and long exports. <a href="#FR-2">FR-2</a></td></tr>
      <tr class="do-nothing"><td>Do nothing: browser download</td><td>11% of exports fail</td><td>The problem stays.</td></tr>
      <tr><td>Email with the file</td><td>2 points</td><td>Mail servers refuse large attachments.</td></tr>
    </tbody>
  </table></div>
  <p class="revisit"><b>Revisit if:</b> the signal that opens the decision again.</p>
  <p class="adr">Recorded in <a href="../../adr/0001-export-jobs-on-the-queue/index.html">ADR-0001</a>.</p>
</article>
```

| Piece | Rule |
|-------|------|
| `id`, `data-kind` | `DEC-n`; `product` or `technical` |
| `table.options` | Two options or more. Each has a name, a cost and a verdict. |
| `tr.chosen` | Exactly one. It links the place in this page where the PRD uses it (`href="#…"`). |
| `tr.do-nothing` | Necessary for a product decision. Not permitted for a technical decision. |
| `p.revisit` | Necessary |
| `p.adr` | Optional: a relative link to the `index.html` of the ADR. `adr new --prd <dir> --decision DEC-n` writes it. |

## 16. Risks (`#risks`)

A table: risk, likelihood, impact, mitigation.

## 17. Open questions (`#open-questions`)

Each question, who answers it, and the date. An empty list says "None".

## 18. Interview record (`#interview`)

One row for each question of the interview, in `table.interview`: the question, the answer and
the source. The source is "User", "Code" (with the path), the name of a document
("One-pager"), or "Assumption". A fact that a source gave and a question that the author did
not ask are rows too. `check` needs one row or more with the three cells. The record has the
same markup in each skillsaw page (`skillsaw-interviews.md`, section 5).

```html
<table class="interview">
  <thead><tr><th>Question</th><th>Answer</th><th>Source</th></tr></thead>
  <tbody>
    <tr><td>How long does the export file stay?</td><td>7 days (recommended option).</td><td>User</td></tr>
    <tr><td>How often does the dialog ask for the progress?</td><td>Each 2 seconds, as in the import dialog.</td><td>Code</td></tr>
  </tbody>
</table>
```

## 19. Changelog (`#changelog`)

A table with one row for each change: date (`YYYY-MM-DD`), author, change. The index shows the
newest row. The author of a row that an agent writes is the name of the owner with "(agent)"
after it.
