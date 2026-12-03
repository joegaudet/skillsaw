# Interview: prd

The method is in `skillsaw-interviews.md`. Read the sources first, then ask only the gaps.
A PRD with no one-pager is a large task: 11 to 20 questions. With an approved one-pager, few
questions remain.

## Sources to read first

- **The feature one-pager** of the feature (`docs/one-pagers/<date>-<slug>/index.html`), with
  its `ui/` pages and its interview record. It answers the questions about the problem, the
  users, the scope, the UI, the flag and the release steps. Do not ask them again. A skip
  rule below names the part of the one-pager that has the answer.
- The request of the user, and the issue, the PR or the thread that it links.
- `docs/prd/` and `docs/adr/`: the PRDs and ADRs that are near the feature.
- The code that the feature touches: the models, the routes, the screens, the jobs, the tests.
- `.skillsaw/config.json`: `prd.audiences`, `prd.regimes`, the `docs` folders and the livery.
- The documents of the repo about privacy, security and releases, if it has them.
- Prior art: the products and the UX standards that you found, with their URLs.

## Question bank

Make each question specific to what you found ("`ExportHandler.get` renders in the request;
does the job start there or in a new endpoint?"). Put the option that you recommend first.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| There is no approved one-pager for this feature. What do you want to do? | When no one-pager exists: **Write the one-pager first** (recommended): the `feature-one-pager` skill makes the plan, then the PRD gives the details. **Continue with no one-pager**: the PRD asks more questions. **Use a one-pager at another path**: the user gives the folder. When a one-pager exists with the status Draft or In review: **Wait for the approval of the one-pager** (recommended): stop here. **Continue with a draft PRD**: the PRD uses the one-pager as it is and stays in the status Draft until the one-pager is approved. | An approved one-pager for the feature is in `docs/one-pagers/`. | If this skill stops for the one-pager skill, the `--one-pager` argument, and the question budget. |
| Is this a change to a thing that exists, or a new thing? | **Standard** (recommended when the code has the feature today). **Greenfield**: a new product, service or module. | The code answers it, or the request says "new" or "greenfield". | The `--greenfield` argument, section 5 and the screen states. |
| Who owns the PRD and approves it? | **The owner of the one-pager** (recommended). **A different person**: the user gives the name. | `dd[data-meta="owner"]` of the one-pager or the request names the owner. | The `--owner` argument and the *Owner* cell. |
| Which customers is this for? | **The groups of the one-pager** (recommended). **All**. **Some groups**: the user names them (with `prd.audiences`: names from that list). | `#change` of the one-pager says who uses the feature. | `#customers`, and `data-customers` when the config has `prd.audiences`. |
| Which persons in the company must review this, or get a change from it? | **None** (recommended for an internal change). **The teams that you found** (support, sales, legal): name them. **Other names**: the user gives them. | The request names the reviewers. | `#stakeholders`. |
| Which result shows that the feature works, with a number? | **The metric that you found in the request or the code, with a target** (recommended). **A different metric**: the user gives it. **No number is known**: record it as an open question. | The request or the issue gives the metric and its target. | `#goals` and `#observability`. |
| What does a reader expect that this PRD does not do? | **The non-goals of the one-pager** (recommended). **Add one**: the user names it. | `#change` of the one-pager has a "Not in scope" list. | The non-goals in `#goals`. |
| Which scenario is most important, and which error case must work? | **The scenarios that you found** (recommended): list 2 or 3 with one error case. **Add a scenario**: the user gives it. | The `ui/` mock-ups of the one-pager show the main flow and the error states. | `#users`, the acceptance criteria and the screens. |
| Where does the new logic go in the code? | **The place that the code of today points to** (recommended): name the module. **A new module or service**: the user says where. **An architecture decision**: write an ADR for it. | One place is clear from the code, or `#codebase` of the one-pager names it. | `#proposed`, the class diagrams, and a decision card or an ADR. |
| Which data does the feature add or change, and does old data need a backfill? | **The model change that you found** (recommended): name the fields. **A new table**. **No data change**: `p.no-change` in the data model. | `#migrations` of the one-pager lists the migrations. | The data model diagram and `#rollout`. |
| Which parts of the API change (HTTP endpoints, library functions or CLI commands), and who can call them? | **The endpoints, functions and commands that you found** (recommended): list each with its permission. **Add or remove one**: the user names it. **No API change**: `p.no-change` in the API. | The feature has no API, or `#interface` of the one-pager lists the endpoints, functions and commands. | The API cards (`details.endpoint`, with `data-kind` for a function or a command) and `#security`. |
| Which limit must the feature keep: time, volume, accessibility or cost? | **The limit that the problem gives** (recommended): name the number and how to measure it. **A different limit**: the user gives it. **No limit is known**: one NFR with an open question. | The request gives the limits with their numbers. | The `NFR-n` requirements. |
| The feature touches this personal or sensitive data: (name the data that you found). Which privacy or compliance rule applies to it? | **The regimes of `prd.regimes`** (recommended when the config names them): one row each. **No rule applies**: say why in `#security`. **A regime that the config does not name**: the user names it (for example GDPR); write it into `prd.regimes` of `.skillsaw/config.json` before `prd new`. **Not known**: the regimes stay TBD while the PRD is a draft. | The code and the one-pager show that the feature touches no personal or sensitive data. Tell the user that in one line. `prd.regimes` has no default: with no `prd.regimes` key, the repo has no regime. | `prd.regimes`, `#compliance` and `#security`. |
| For each regime in the config: does it apply to this change? | **No, with the reason** (recommended when the feature touches no sensitive data). **Yes**: name the requirement that handles it. **TBD**: decide before approval. | `prd.regimes` is empty or absent, or the answer about sensitive data decides each regime. | The rows of the regimes table and the linked `NFR-n`. |
| Which screens change, and what shows them in the PRD? | **The `ui/` mock-ups of the one-pager** (recommended): each screen state embeds one. **Screenshots**: the user gives the files. **No screen changes**: one `p.no-ui` line. | `#examples` of the one-pager has a mock-up for each screen, or the change has no UI (`data-ui="none"` on its `#interface`). | The `figure.screen` blocks and the frontend class diagram. |
| Which product or UX standard is the best example for this job? | **The prior art that you found** (recommended): name it with its source. **A different product or standard**: the user gives it and the link. | The change has no UI. | The `article.prior` cards. |
| Is there a walkthrough of the flow? | **Not yet** (recommended before the feature is built): the link stays empty until the status Shipped. **Link the walkthrough page of the repo**, when one exists in `docs/walkthroughs/`. **An https URL**: the user gives it. | The change has no UI, or the feature is not built and no walkthrough exists: the link stays empty. | `a.walkthrough`. |
| How does the feature go to users, and how do we go back? | **The release steps of the one-pager** (recommended). **A flag with stages**: the user gives the stages. **One release, no flag**: say how to go back. | `#release` of the one-pager has the steps (`ol.steps`) with the rollback of each step. | `#rollout` and the sequence of the work items. |
| Which teams do the work, and what is the unit of the estimates? | **The teams that the code owners file names, in points** (recommended). **Other teams or a different unit**: the user gives them. | The repo has one team. | `data-team` and `data-estimate` of each work item. |
| What is not known and needs research, and what do we want but not commit to? | **The spikes and stretch goals that you found** (recommended): list each with a time limit. **None**: say so in one sentence. **Add one**: the user names it. | The request lists them. | The `FW-n` cards. |
| Which decisions in this plan had a second good answer? | **The decisions that you found** (recommended): list each with its options. **Add a decision**: the user names it. | The request names the decisions with their options. | The `DEC-n` cards, and an ADR for an architecture decision: stop at that card and do the `adr` skill with `--prd` and `--decision DEC-n` (SKILL.md, "A decision that needs an ADR"). |
| Two or more real options or designs are open: (name the cards and the screens). Do you want a design review of them, with the votes and notes of the team? | **Yes, of the cards and screens that you name** (recommended when the team must agree): the `design-review` skill makes the review, and the PRD stays a draft until the results are applied. **No**: the owner chooses now. | No card has two or more real options and no screen has two or more designs, or the user said no review. | The `review new --from-prd … --decisions …` call, `p.review` on each card, and the status of the PRD. |
| Which risk is the largest, and what decreases it? | **The risk that you found** (recommended), with the mitigation. **A different risk**: the user gives it. | `#risks` of the one-pager has the risks. | `#risks`. |

## Record

Put each question into `table.interview` of the page, one row each: the question, the answer
and the source. Record a question by its text, not by a number. `skillsaw-interviews.md`
(section 5) gives the sources.

- An answer of the user has the source "User".
- A result of a design review has the source "Review", with the link to the review page.
- A fact that a source gave has that source: "One-pager", "Code" with the path, or the name of
  the document. It is not an assumption.
- A recommended option that you used with no question has the source "Assumption". A question
  that you did not ask because it does not apply is also a row, with the reason.
