---
'@skillsaw/cli': minor
---

Starter review guides, and two changes to the format of a review guide.

The `review-guide` skill ships six starters in `skills/review-guide/starters/`: `django`, `django-migrations`, `rails`, `rails-migrations`, `ember` and `react`. A starter is not active. The skill copies one into the repo with `starter=<name>` (`starter=list` prints them), and its interview offers each starter that matches the manifests of the repo. It removes each glob that matches no file, and tells the user to edit the text.

A section heading of a guide can end with `(Important)` or `(Nit)`: each finding of the section has that severity. A line of a `Flag:` list can end with its own severity. The area reviewer records nothing for a line of a `Do not flag:` list. A `**Must:**` line stays Important, and a section with no severity gives a Nit.

A `REVIEW.md` in a folder below the repo root is a review guide for that folder: the area review of `polish-once` reads it, and the general code review reads only the root `REVIEW.md`. Its name is the path of its folder, so a round record accepts a pass such as `Guide: packages/cli (repo)`. A guide in `.claude/review-guides/` with that name and `paths: []` switches it off.
