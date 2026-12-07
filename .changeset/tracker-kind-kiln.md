---
'@skillsaw/cli': minor
---

The tracker kind `kiln`: `tracker set --kind kiln`. The ticket, tickets and triage skills file issues in Kiln with the issue tools of the Kiln MCP server. `links.json` reads the key of a Kiln issue from its hash route (`#/issues/KLN-14`). The prose hook checks the text of `kiln_create_issue` and `kiln_comment_issue`.

A polish ladder finds its parent from the link of a Kiln issue in the PR body: the hash route names the issue.
