# Interview: coder-insights

The method is in `skillsaw-interviews.md`. Read the sources first, then ask only the gaps.
A run is a small task: 0 to 2 questions, in one round, before step 1. When a caller gives each
argument, ask nothing.

## Sources to read first

- The request of the user, and the arguments.
- `.skillsaw/config.json`: the `polish` section.
- `tree.json`: the count of ladders and rungs, and the `insights` section.
- `gh pr list --state open --search "Coder insights: in:title"`, if `gh` is present.

## Question bank

The option that you recommend is first.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| How many days of polish findings do you want to read? | `60`: about two months of pull requests. `30`: a busy repo with many rounds. `120`: a quiet repo with few rounds. | The `days` argument gives it, or a caller gives it. | The window of `insights collect` and of the threshold. |
| How strong must a group be before a pull request opens? | `3 pull requests from 2 branches`: a problem that comes back, from more than one change. `2 from 2`: a small team or a short window. `5 from 3`: a large team with many rounds. | The `prs` and `branches` arguments give it, or a caller gives it. | The threshold of step 4. |
| How many insight pull requests can be open at one time? | `3`: the team can review each one. `1`: one at a time. `5`: a large team. | The `open` argument gives it, or a caller gives it. | The cap of step 5. |

## Record

This skill makes no page. Give each question, its answer and each assumption in the result.
Record each question by its text.
