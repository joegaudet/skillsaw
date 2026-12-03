---
'@skillsaw/cli': minor
---

Add `polish review`: it posts a polish round as one GitHub review. Each finding is an inline comment on its line, with a reply that gives the remediation and the state. The CLI resolves the thread of each fixed or accepted finding. With no `--post`, it writes the review as JSON. The `polish-once`, `polish-loop` and `pr` skills now write a JSON round record and use it.
