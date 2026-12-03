# Interview: polish-loop

The method is in `skillsaw-interviews.md`. Read the sources first, then ask only the gaps.
A loop is a small task: 0 to 3 questions, in one round, before round 1 of the loop. `polish-once`
asks nothing when this skill calls it.

## Sources to read first

- The request of the user, and the arguments.
- `.skillsaw/config.json`: the `polish` and `pr` sections.
- `git status`, the diff against the base, and the pull request of the branch (`gh pr view`, if
  `gh` is present).
- The case of "Two cases: GitHub or not" in `polish-once`: (a) or (b).

## Question bank

The option that you recommend is first.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| Which review level do you want for each round? | `medium`: read each changed file in full and fix Critical and Important findings. `low`: read only the changed lines and fix Critical findings; it is the fastest. `high`: also read the callers and the tests, and fix Nit findings too; it costs the most. | The `level` argument or `polish.level` gives it, or a caller gives it. | How deep each pass reads and which severities each round fixes. |
| What is the round limit? | `5`: sufficient for most changes. `2`: for a small diff or a low budget. `8`: for a large diff. | The `rounds` argument or `polish.rounds` gives it, or a caller gives it. | The largest number of rounds. |
| Do you want a commit and a review after each round? | `yes`: each round makes one commit and one review, with each finding inline and a reply with its remediation, so the change has a review record. `no`: the changes stay in the working tree, and you commit them. Give the text of the case that applies. Case (a): each round pushes the commit and posts the review on the pull request. Case (b): each round writes the review to `.skillsaw/polish/<branch-slug>/round-<n>.json` and `round-<n>.md` and prints it, and it pushes only to a GitHub host. In case (b), put `no` first. | The `comments` argument or `polish.comments` gives it, or a caller gives it. | Step 9 of `polish-once` in each round. |
| Which base do you want for the diff? | The base that you found, with the reason. One or two other branches that are possible. | The `base` argument, the pull request or `pr.base` gives it, or only one base is possible. | The diff that the passes read. |

## Record

This skill makes no page. Give each question, its answer and each assumption in the result.
Record a question by its text, not by a number.
