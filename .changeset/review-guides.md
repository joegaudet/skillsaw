---
'@skillsaw/cli': minor
---

Add `polish guides`: it prints each `REVIEW.md` of a diff, in the root of the repo and in each folder above a changed file. The round record has a new `guides` field. `polish review` refuses a record that does not list each guide of the diff, and the review body names the guides. The code-review pass of `polish-once` and the Review role of `code-quality` read each guide and check the diff against its rules. The STE hook now also reads a `gh api` call that writes to a pull request or an issue. It also reads the GitHub tools that end in `_write`. So the comments of a code review are STE too.
