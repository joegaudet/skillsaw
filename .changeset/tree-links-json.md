---
'@skillsaw/cli': minor
---

`tree build` also writes `links.json` next to `tree.json`. It maps each issue to its work items, and gives each work item with its title, issue URL, requirements, decisions, ADRs and dependencies. It also gives the title, the kind and the repo path of each PRD, ADR and one-pager. A review app or an agent reads the plan of an issue from this one file. The issue ID is the `ABC-123` part of a Linear or Jira URL, or `owner/name#123` for GitHub. The keys are sorted and the file has no time, so the build writes it only when the plan changes. `tracker set --issue-url URL` writes `tracker.issueUrl`, the URL of an issue with `{id}` in it, and `links.json` copies it.
