# The words of each tracker

The skills `ticket`, `tickets`, `adr` and `feature-one-pager` use generic words. This table
gives the name of each one in each tracker. `tracker show` gives the tracker of the repo.

| Generic word | Linear | GitHub | Jira | Kiln |
|--------------|--------|--------|------|------|
| Ticket | Issue | Issue | Issue (story, task or bug) | Issue, with a key such as `KLN-14` |
| Epic: a parent ticket with child tickets | A parent issue with sub-issues | A parent issue with sub-issues | Epic | A parent issue with child issues |
| Project: a container of tickets, with a goal and a date | Project | Project (a GitHub Project board) | A parent above the epics (for example an initiative), or a fix version | Project |
| A dependency between tickets | *Blocked by* and *blocks* relations | *Blocked by* and *blocking* relations | *Is blocked by* and *blocks* links | Blockers |
| A dependency between epics or projects | Project dependencies, or relations on the parent issues | Relations on the parent issues | Links on the epics | Blockers on the parent issues |
| Space (`tracker.space`) | The team key | The repo, `owner/name` | The project key | The team key, such as `KLN` |
| Estimate | Estimate | A number field of the project | Story points | Three fields: the minimum, the median and the maximum |
| Priority | Priority | A single-select field of the project, or a label | Priority | Priority |

## Rules

- Use the tool for the tracker that the agent has: an MCP server, or a CLI such as `gh`. If the
  agent has none, give the text to paste.
- When the tracker has no field for a value (for example no estimate field), put the value in
  the title as a prefix, for example `[3]`, and tell the user.
- A GitHub Project board has no dependency field. Put the relations on the issues.

## Kiln

Kiln is the tracker of Ember Workbench (`tracker set --kind kiln --space KLN`). Its MCP server
is on the desktop app, or on the Kiln server for a cloud session.

- Use the issue tools of the Kiln MCP server: `kiln_create_issue` files an issue,
  `kiln_comment_issue` adds a comment, and `kiln_issue` and `kiln_ready_issues` read issues.
  If the agent does not have the tools, give the text to paste.
- `kiln_create_issue` takes the parent, the project, the three estimates and the blockers. A
  blocker is the key of an issue that you filed before. So file the tickets in the order of the
  path.
- The tools cannot set a status, move an issue or change a blocker later. Give each of these
  writes to the user as a step to do by hand.
- Give each ticket the three estimates. The size of the ticket is the median. For a PRD work
  item, the minimum and the maximum come from `data-estimate-min` and `data-estimate-max` of
  its card. When the card has no value, ask the user, or leave the field empty.
- Kiln does not let an agent set *Done*, merge or approve.
- After the write, put the issue URL into `data-issue` of the work item card. `tree build` then
  writes the key of the issue into `links.json`.
