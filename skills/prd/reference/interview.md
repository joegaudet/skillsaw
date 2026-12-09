# Interview: prd

The method is in `skillsaw-interviews.md`. Ask the six free-text questions (section 11), and
nothing more.

## Free-text questions

| # | Question | Section |
|---|----------|---------|
| 1 | What is the problem, in your own words? | `#problem` |
| 2 | Who are the users, and what must each one do? | `#users` |
| 3 | What must be true when it is done? Write each one as a plain sentence; the agent writes the Given/When/Then. | The requirements and their acceptance criteria |
| 4 | What is in scope, and what is not? | `#goals` and the non-goals |
| 5 | What must it never do? | The NFRs, `#security` |
| 6 | Which decisions are still open? | A decision card and an ADR for each one |

## Sources to read first

- **The idea one-pager**, with its `ui/` mock-ups, blast radius, appetite and open questions. The PRD stays inside the appetite. A skip rule that names a part of a one-pager means the same part of the idea.
- The request, and the issue, PR or thread that it links.
- Near PRDs in `docs/prd/` and ADRs in `docs/adr/`.
- The code that the feature touches: today's behaviour (standard) or each connected system
  (greenfield).
- `.skillsaw/config.json` (the `docs` folders, `prd.audiences`, `prd.regimes`, the livery), and
  the privacy, security and release documents of the repo.
- Prior art, with the URL of each source. With no web search tool, ask the user.

## Gaps to fill

These are not questions for the user: the interview has only the free-text questions. Find
each answer in the answers of the user and in the sources. If you cannot find it, use the first
option, record it with the source "Assumption", and show it in the polish. An offer (a design
review, tickets) stays an offer: start none with no yes.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| There is no accepted idea for this feature. What do you want to do? | None: **Write it first** (`idea` skill). **Continue with none**. **Use one at another path**. Draft or In review: **Wait for its acceptance** (stop). **Continue with a Draft PRD** (Draft until the idea is accepted). | An accepted idea is in `docs/ideas/`. | A stop, `--idea`, the budget. |
| Is this a change to a thing that exists, or a new thing? | **Standard** (the code has it). **Greenfield**. | The code or the request answers it. | `--greenfield`, section 5, the screen states. |
| Who owns the PRD and approves it? | **The owner of the one-pager**. **A different person**. | The one-pager or the request names the owner. | `--owner`, the *Owner* cell. |
| Which customers is this for? | **The groups of the one-pager**. **All**. **Some groups** (from `prd.audiences`). | `#change` of the one-pager says who uses the feature. | `#customers`, `data-customers`. |
| Who in the company must review this, or gets a change from it? | **None** (internal change: delete `#stakeholders`). **The teams that you found** (support, sales, legal). **Other names**. | The request names the reviewers. | `#stakeholders`. |
| Which result shows that the feature works, with a number? | **The metric that you found, with a target**. **A different metric**. **Not known** (open question). | The request or issue gives the metric and target. | `#goals`, `#observability`. |
| Where does the new logic go in the code? | **The module that the code points to**. **A new module or service**. **An architecture decision** (ADR). | One place is clear from the code, or `#codebase` of the one-pager names it. | `#proposed`, the class diagrams, a decision card or ADR. |
| Which data does the feature add or change, and does old data need a backfill? | **The fields that you found**. **A new table**. **No change** (`p.no-change`). | `#migrations` of the one-pager lists the migrations. | The data model diagram, `#rollout`. |
| Which parts of the API change (HTTP endpoints, library functions or CLI commands), and who can call them? | **The ones that you found, with permissions**. **Add or remove one**. **No change** (`p.no-change`). | The feature has no API, or `#interface` of the one-pager lists them. | The API cards (`details.endpoint`, `data-kind`), `#security`. |
| Which limit must the feature keep: time, volume, accessibility or cost? | **The limit that the problem gives, with a number and a measure**. **A different limit**. **Not known** (an NFR with an open question). | The request gives the limits with numbers. | The `NFR-n` requirements. |
| The feature touches this personal or sensitive data: (name it). Which compliance rule applies? | **The regimes of `prd.regimes`**. **None** (say why in `#security`). **Another regime** (for example GDPR): write it into `prd.regimes` before `prd new`. **Not known**: TBD while Draft. | The feature touches no such data: tell the user in one line. No `prd.regimes` key means no regime. | `prd.regimes`, `#compliance`, `#security`. |
| For each regime in the config: does it apply to this change? | **No, with the reason**. **Yes**, with the requirement that handles it. **TBD** until approval. | No regime, or the previous answer decides each one. | The regime rows, the linked `NFR-n`. |
| Which screens change, and what shows them in the PRD? | **The `ui/` mock-ups of the one-pager**. **Screenshots** from the user. **None** (`p.no-ui`). | The one-pager has a mock-up for each screen in `#examples`, or `data-ui="none"` on `#interface`. | The `figure.screen` blocks, the frontend class diagram. |
| Which product or UX standard is the best example for this job? | **The prior art that you found**. **Another, with its link**. | The change has no UI. | The `article.prior` cards. |
| Is there a walkthrough of the flow? | **Not yet** (empty until Shipped). **A page in `docs/walkthroughs/`**. **An https URL**. | No UI, or not built and no walkthrough. | `a.walkthrough`. |
| How does the feature go to users, and how do we go back? | **The release steps of the one-pager**. **A flag with stages**. **One release, no flag**, with the way back. | `#release` of the one-pager has `ol.steps` with rollbacks. | `#rollout`, the work item order. |
| Which teams do the work, and what is the unit of the estimates? | **The code owners teams, in points**. **Other teams or unit**. | The repo has one team. | `data-team`, `data-estimate`. |
| What needs research, and what do we want but not commit to? | **The spikes and stretch goals that you found, with time limits**. **None** (delete `#future-work`). **Add one**. | The request lists them. | The `FW-n` cards. |
| Two or more real options are open: (name the cards and screens). Do you want a design review with the votes of the team? | **Yes, of the ones that you name** (the team must agree; the PRD stays Draft until applied). **No**: the owner chooses now. | No such card or screen, or the user said no review. | `review new --from-prd … --decisions …`, `p.review`, the PRD status. |
| Which risk is the largest, and what decreases it? | **The risk that you found, with its mitigation**. **Another risk**. | `#risks` of the one-pager has the risks. | `#risks`. |

## Record

Record each question in `table.interview` as `skillsaw-interviews.md` (section 5) says. A fact
from the one-pager has the source "One-pager". A review result has "Review" and the link.
