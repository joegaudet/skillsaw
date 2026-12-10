---
'@skillsaw/cli': minor
---

Review guides. The new `review-guide` skill writes one Markdown file with the review knowledge of one area of responsibility: its `name`, the `paths` globs of its files, and its `**Must:**` lines. An agent finds the guides in `.claude/review-guides/` and `.agents/review-guides/` of the repo, in `~/.claude/review-guides/` of the user, and in `review-guides/` of the plugin. The nearest guide of a name wins, and `paths: []` switches a guide off.

The code-review pass of `polish-once` now ends with an area review. Each guide that matches the changed files gets one review, with only that guide and those files. A guide finding is a Nit, and a break of a Must line is Important. `polish review` and the quality report accept the pass `Guide: <name> (<level>)` in a round record, and show one row for each guide in the Passes table. `polish-loop` uses, after round 1, only the guides that match the files that the round before changed.
