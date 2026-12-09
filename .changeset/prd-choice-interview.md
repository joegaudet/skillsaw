---
'@skillsaw/cli': minor
---

The `prd` skill now asks a choice interview (`skillsaw-interviews.md`, section 12), as the `idea`
skill does. The idea already has the words of the user, so the PRD asks no free-text question.
Round 1 asks the source and the owner. Round 2 asks what must be true, what it must never do, the
scope and the users, with options from the idea and the code. Round 3 asks one follow-up for each
open question of the idea: an answer now, an ADR, or an open question.
