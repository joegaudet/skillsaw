# Interview: pr

The method is in `skillsaw-interviews.md`. Read the sources first, then ask only the gaps.
A pull request is a small to medium task: 0 to 6 questions, in two rounds. Round 1 is the
questions about the polish, the order, the level and the comments. Round 2 is the other
questions, and it changes with the answers of round 1.

## Sources to read first

- The request of the user, and the arguments.
- `.skillsaw/config.json`: the `pr` and `polish` sections.
- `git status`, the commits and the diff against the base.
- The pull request template of the repo, and `gh pr view` (if `gh` is present).
- The case of "Two cases: GitHub or not" in `SKILL.md`: (a) or (b).

## Question bank

The option that you recommend is first.

The confirmation in step 3 of the skill is not a question of this bank. It shows the title
and the answers together, and the user says yes or gives a correction.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| How much polish do you want? | `loop`: repeat the four passes until the diff is stable; it gives the best result. `once`: one round; it is faster. `none`: open the pull request with no polish. | The `polish` argument or `pr.polish` gives it. | Step 6: which skill runs. |
| Do you want to open the pull request first, or polish first? | `pr-first`: open the pull request, then polish; each round is one commit that the reviewers can see. `polish-first`: polish, then open the pull request with the final code only. Give the text of the case that applies. In case (b), no pull request opens, and the two orders work: `pr-first` writes `pull-request.md` first, then makes one commit and one `round-<n>.md` for each round; `polish-first` makes one commit with all rounds. | The `order` argument or `pr.order` gives it, or the polish is `none`. Do not skip it because the case is (b). | The order of steps 4, 5 and 6. |
| Which review level do you want? | `medium`: read each changed file in full and fix Critical and Important findings. `low`: read only the changed lines and fix Critical findings; it is the fastest. `high`: also read the callers and the tests, and fix Nit findings too; it costs the most. | The `level` argument or `polish.level` gives it, or the polish is `none`. | How deep each pass reads and which severities each round fixes. |
| Do you want a review for each round? | `yes`: one review for each round, with each finding inline and a reply with its remediation; the change gets a review record. `no`: the polish posts nothing. Give the text of the case that applies. Case (a): the reviews go on the pull request. Case (b): each review goes to `.skillsaw/polish/<branch-slug>/round-<n>.json` and `round-<n>.md`, and to the reply. | The `comments` argument or `polish.comments` gives it, or the polish is `none`. | If each round commits and makes a review. |
| What is the round limit of the loop? | `5`: sufficient for most changes. `2`: for a small diff or a low budget. `8`: for a large diff. | The `rounds` argument or `polish.rounds` gives it, or the polish is not `loop`. | The largest number of rounds. |
| Do you want a draft pull request? | `draft`: reviewers get no request until you mark it ready. `ready`: reviewers get the request now. | The `draft` argument or `pr.draft` gives it, or the case is (b): no pull request can open. | The `--draft` flag in step 5. |
| The remote is not a GitHub host. Do you want to push the branch to it? | `no`: the commits stay local, and the pull request text is in `.skillsaw/polish/<branch-slug>/pull-request.md`. `yes`: push the branch to `origin`; you then open the request on that host with the text of the file. | The case is (a), the remote is a GitHub host, there is no remote, or the request of the user asks for the push. | The push in step 4, and the push of each polish round. |
| Which base branch do you want? | The base that you found, with the reason. One or two other branches that are possible. | The `base` argument or `pr.base` gives it, or only one base is possible. | The base of the pull request and of the diff. |
| The title pattern needs a value that the branch and the commits do not give (for example `{ticket}`). What is it? | `none`: leave the placeholder out. The values that you found as candidates. | `pr.titlePattern` is absent, or each placeholder has a value. | The title. |

## Record

This skill makes no page. Give each question, its answer and each assumption in the result.
Record a question by its text, not by a number.
