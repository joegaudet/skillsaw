# Interview: design-review

The method is in `skillsaw-interviews.md`. Read the sources first, then ask only the gaps.
A review of one to five choices is a medium task: 4 to 10 questions. A reviewer (procedure B of
SKILL.md) gets no interview of this bank: the steps of the review are the questions.

## Sources to read first

- The request of the owner.
- The PRD: each decision card (`article.decision#DEC-n`) with its options, its chosen option and
  its reason, and the screens.
- The one-pager: each `.tab-panel` with two mock-ups or more, and its `p.viewer-say`.
- `docs/design-reviews/`: a review of the same choices, and its rounds.
- `.skillsaw/config.json`: the `docs` folders and the livery.

## Question bank

Put the option that you recommend first.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| What must this review decide, in one sentence? | **The sentence that you wrote from the open choices** (recommended). **Other words**: the owner gives them. | The request gives the purpose. | `purpose`, the `p.lead` of the page and the invite text. |
| Which choices go into the review? | **Each open decision card with two or more real options, and each screen with two or more mock-ups, that you found** (recommended): list each. Do not list a decided card: its chosen option is an answer of the owner, or an ADR records it. **Only some of them**: the owner names them. **Add a choice**: the owner names it. **Also test a decided card**: only when the owner asks to test the decision with other people. | The request names the choices. A review needs a "yes" of the owner: if the owner says no review, stop. | `--decisions`, `--from-prd`, `--from-one-pager`, and the steps. One `interview` row for each decided card that stays out. |
| Do you approve this list of steps? | **Yes** (recommended): open the review. **Change the list**: the owner names the change (`review remove-step` takes a step out). **Split it into two reviews**: when it takes more than 10 minutes, or has more than 15 steps. | Never skip. Ask it after the build (SKILL.md, step 4). | The steps of `review.json`. |
| Who reviews, and in which roles? | **Engineers, designers and product owners of the team** (recommended): the names come from the claude.ai sign-in, so the agent does not need them. **Only some roles**: the owner names them. | The request names the reviewers. | The invite text and the roles that the summary shows. |
| Is there a deadline? | **No deadline** (recommended for a small team): the owner closes the review. **A date**: the owner gives it. | The request gives a date. | `deadline`, the intro of the page and the invite. The CLI does not close the review at the deadline. |
| Who sees the answers while the review is open? | **Each reviewer sees only their own answers; the owner sees who answered and how far** (recommended). **The same, and the owner sees the answers before the close**: tell the owner that the reviewers then see this in the intro text. | The owner has no wish about it: use the recommended option and record it as an assumption. | The intro text of the page. The db rules stay the same. |
| Do the verdicts need other words? | **The default words** (recommended): Use proposed, Keep current, Needs change; Accept, Needs change, Reject; options A to D or None. **Other words**: the owner gives them for one set. | The owner has no wish about it. | `verdicts` of `review.json`. |
| What happens when a step changes after the reviewers answered? | **A new round with the changed steps only** (recommended): the answers to the other steps stay. **A new review**: when most steps change. | The review is new, with no round. | `review round`, or a new folder. |
| Which URL opens the files of the repo for a reviewer? | **The URL from the git remote and the branch** (recommended), for example `https://github.com/<owner>/<repo>/blob/<branch>/`. **No URL**: the page shows each repo path as text. **Other URL**: the owner gives it. | The git remote is a GitHub URL: set `repoUrl` from the remote and the branch, ask nothing, and record it with the source Code. | `repoUrl` of `review.json`: the evidence links and the PRD and one-pager links of the page. |
| How do the reviewers get the review? | **A claude.ai link** (recommended when the agent can publish an artifact): sign-in, saved answers, the owner view. **The folder in the repo**: the reviewers open `index.html` and send a response file, or answer with Claude Code. | The agent cannot publish an artifact: use the folder. | Step 5 of SKILL.md, and the `--link` of `review invite`. The agent sends nothing. |

## Record

Put each question, its answer and its source into the `interview` list of `review.json`: one
object for each question, with `question`, `answer` and `source`. The source is "User", "Code"
with the path, the name of a document, or "Assumption" (`skillsaw-interviews.md`, section 5).
Record a question by its text, not by a number.
