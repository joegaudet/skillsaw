---
'@skillsaw/cli': minor
---

Add the option `report=repo` (config `polish.report`) to `polish-once` and `polish-loop`. With it, a round commits its quality report page into the quality folder of the branch. The round record keeps its page key, such as `quality/2026-12-04-feat-row-pinning`. The default stays `report=artifact`, the claude.ai artifact of the polish ladder. `quality report` now prints the page key of a report in the quality folder as its last line. `polish review` refuses a page key whose folder has no report page. It links the page in the bundle of the knowledge base, else under `tracker.pagesUrl`, else gives its path. The review body gives that link in a line after the header table, for example `The quality report: https://claude.ai/artifact/abc#quality-2026-12-04-feat-row-pinning`. A published claude.ai report gets the same line, with its URL. The Report cell keeps its link.

`polish ladder add` also accepts a page key in `report`, and refuses one whose folder has no report page. So a round with `report=repo` adds a rung to the ladder of its branch too. It finds the parent as for a published report: `--parent`, the pull request body, the ticket, else the Maintenance group. The rung links the report page in the knowledge base, the bundle and the strip of rounds of a later report.

`tree build` places the report page of each rung under the page of the parent of its ladder, for example the PRD of the work item. A manual parent in `place` wins. The report pages of a ladder with no parent go in the Maintenance group. The knowledge base, the bundle viewer and the map show each one next to its ladder, and `tree check --strict` does not report them.

The review body of `polish review` now starts with the polish marker, an HTML comment that GitHub does not show: `<!-- skillsaw:polish {"round":2,"report":"quality/<folder>"} -->`. A review app finds each polish round of a pull request with it. `report` is in the marker only for a page key. Each `<` and `>` of the JSON is an escape, so the comment cannot close early.

The side tree of each page leaves out the quality reports, except the own entry of a report. Only the knowledge base lists them. So a round changes the report folder, the quality index, the knowledge base page, the quality history and `tree.json`, and no other page.
