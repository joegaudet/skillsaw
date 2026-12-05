---
'@skillsaw/cli': minor
---

Add the option `report=repo` (config `polish.report`) to `polish-once` and `polish-loop`. With it, a round commits its quality report page into the quality folder of the branch. The round record keeps its page key, such as `quality/2026-12-04-feat-row-pinning`. The default stays `report=artifact`, the claude.ai artifact of the polish ladder. `quality report` now prints the page key of a report in the quality folder as its last line. `polish review` refuses a page key whose folder has no report page. It links the page in the bundle of the knowledge base, else under `tracker.pagesUrl`, else gives its path.

The review body of `polish review` now starts with the polish marker, an HTML comment that GitHub does not show: `<!-- skillsaw:polish {"round":2,"report":"quality/<folder>"} -->`. A review app finds each polish round of a pull request with it. `report` is in the marker only for a page key. Each `<` and `>` of the JSON is an escape, so the comment cannot close early.

The side tree of each page leaves out the quality reports, except the own entry of a report. Only the knowledge base lists them. So a new report changes the report folder, the quality index, the knowledge base page and the quality history, and no other page.
