---
'@skillsaw/cli': minor
---

Add the `coder-insights` skill. It reads the polish findings of the last 60 days and makes groups of the same problem. A group passes with findings in 3 pull requests from 2 branches. The skill opens one draft pull request for the strongest group, on the branch `insights/<id>`, with the title prefix `Coder insights:`. The change is a check, a review guide line, a rule or a skill, in that order of preference. A check gets a replay on the code before each fix and on the default branch. The first line of the body is the marker `<!-- skillsaw:insight {"group":"<id>"} -->`. A repo has 3 or fewer insight pull requests open. With the arguments `days=60 prs=3 branches=2 open=3`, the skill asks nothing, and the last line of its result is JSON.

The CLI gets the `insights` command: `collect` gives the findings of the rungs of a time window with no network call, `add` records a group in `tree.json`, `sync` reads the state of its pull request and counts the recurrence, and `dismiss` records a dismissal. The knowledge base shows the groups in the pane "Findings that come back", and `links.json` gets an `insights` key.
