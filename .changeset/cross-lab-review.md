---
'@skillsaw/cli': minor
---

A review can now come from a different AI lab. `polish-once`, `polish-loop`, `pr` and the `quality-reviewer` agent take `reviewer=self|auto|<lab>[/<model>]` (config `polish.reviewer`). The new rule `cross-lab-review.md` gives the read-only CLI of each lab: `claude`, `codex`, `gemini`, and `opencode` for each other lab. The round record has the optional fields `reviewer` and `authors`, and `polish review` writes them into the polish marker, so a review app can show who wrote the code and who reviewed it. The area review of the review guides obeys `reviewer` too: with `reviewer` not `self`, the CLI of the reviewer lab does the review of each matched guide, and the agent then makes sure that each finding is real. If the CLI is missing or fails, the agent does the area review and writes the reason in the round notes.
