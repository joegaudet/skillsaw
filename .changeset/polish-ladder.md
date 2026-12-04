---
'@skillsaw/cli': minor
---

Add `skillsaw polish ladder add` and `polish ladder sync`. Each polish round of a pull request becomes a rung of the ladder of its branch, in the `artifacts` section of `tree.json`. A rung links the quality report of its round, with its health and its open findings. The knowledge base shows each ladder in the Polish row of its project, under its work item. A pull request with no plan goes in the Maintenance group. What's new has one row for each rung. The report of a round shows its place: the crumbs, the plan, the pull request and the strip of rounds. `polish review` gives the review body the order and the words of the report. In the bundle, the tree of the viewer and the map list the pull requests too.
