---
'@skillsaw/cli': minor
---

Add `polish review`: it posts a polish round as one GitHub review. Each finding is an inline comment on its line, with a reply that gives the remediation and the state. The CLI resolves the thread of each fixed or accepted finding. With no `--post`, it writes the review as JSON. The `polish-once`, `polish-loop` and `pr` skills now write a JSON round record and use it.

The `skillsaw-review` GitHub App posts the review (`polish app`, `polish app set`); with no app, it posts as you with a skillsaw line. Each comment shows the pass, the severity and the level with an emoji, each reply gives the state and then the change, and the body lists the findings that a higher level fixes. Add `polish remap` (move findings after a rebase), `polish stack` (the pull requests of a stack, bottom up), and the verify phase and checked passes in the round record.
