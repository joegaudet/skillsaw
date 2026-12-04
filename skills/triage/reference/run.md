# The run file

`triage.json` is the source and the state of a run. `triage new` writes the run fields. The agent
adds the items with `triage add`, and edits the item fields by hand. After each edit, run
`triage build <dir>`. `triage check <dir>` finds each problem in the file.

## Run fields

| Field | Value | Who writes it |
|-------|-------|---------------|
| `title`, `owner`, `date`, `scope` | Text. `date` is `YYYY-MM-DD`. | `triage new` |
| `status` | `open` or `done` | `triage new`, `triage status` |
| `tracker` | `{ "kind", "space" }` from the tracker config | `triage new` |
| `published` | `{ "url", "date" }`: the claude.ai link | `triage publish-record` |
| `items` | The list of items (below) | `triage add`, the agent |
| `changelog` | Rows of `{ "date", "author", "change" }` | The CLI |

## Item fields

| Field | Value |
|-------|-------|
| `id` | The key of the item in the tracker. One time in the run. |
| `type` | `project` or `epic` |
| `title` | Text |
| `url` | The absolute `https://` link of the item in the tracker |
| `signals.updated` | The date of the last update, `YYYY-MM-DD` |
| `signals.description` | `none` (empty), `short` (one or two lines, or no goal), or `ok` |
| `signals.owner` | The name of the owner, or `""` for none |
| `signals.targetDate` | The target date, `YYYY-MM-DD`. Leave it out when there is none. |
| `signals.openIssues`, `signals.doneIssues` | The counts of open and done child tickets |
| `state` | `pending`, `decided`, `applied` or `skipped`. `triage add` sets `pending`. |
| `verdict` | The verdict (below) |
| `interview` | Rows of `{ "question", "answer", "source" }`. The source is User, Code, Tracker, Assumption, or the name of a page. |
| `applied` | The list of writes (below) |

`triage add` takes a JSON list of items with `id`, `type`, `title`, `url` and `signals`. For an
`id` that is already in the run, it changes only `title`, `url` and `signals`.

## Verdict fields

| Field | Value | For |
|-------|-------|-----|
| `kind` | `prd`, `describe`, `close`, `keep`, `merge`, `split` or `defer` | Each verdict |
| `reason` | One or two sentences | Each verdict |
| `prd` | `later` or `inline` | `prd` |
| `prdPage` | The repo folder of the one-pager or the PRD | `prd`, mode `inline` |
| `description` | The new interim description, in Markdown | `describe` |
| `into` | `{ "id", "url" }` of the target | `merge` |
| `parts` | The titles of the new items, 2 or more | `split` |
| `until` | `YYYY-MM-DD`. Optional. | `defer` |

## Applied entries

Each write to the tracker is one entry: `{ "action", "date", "detail", "url" }`.

| Field | Value |
|-------|-------|
| `action` | `comment`, `status`, `description`, `move`, `create` or `label` |
| `date` | The date of the write |
| `detail` | The target of the write, so that a continued run can find it. It is the item id for a comment, the new status, or the ticket id of a move. It is the title of a created item, or the label name |
| `url` | The link that the tracker gives for the write, when it gives one |

Before a write, look for an entry with the same `action` and `detail`. When there is one, the
write is done: do not do it again.

## One item, from collected to applied

After `triage add`:

```json
{
  "id": "ACME-40",
  "type": "epic",
  "title": "Invoice PDF layout",
  "url": "https://tracker.example.com/ACME/issue/ACME-40",
  "signals": { "updated": "2026-05-01", "description": "none", "owner": "", "openIssues": 3, "doneIssues": 0 },
  "state": "pending"
}
```

After the interview, the agent adds:

```json
"state": "decided",
"verdict": {
  "kind": "merge",
  "reason": "The billing export project has the same goal and an owner.",
  "into": { "id": "ACME-P1", "url": "https://tracker.example.com/ACME/project/billing-export" }
},
"interview": [
  { "question": "Is this work still wanted?", "answer": "Yes, now.", "source": "User" }
]
```

After the user says yes, the agent adds one entry after each write, then sets `state`:

```json
"state": "applied",
"applied": [
  { "action": "move", "date": "2026-12-03", "detail": "ACME-41" },
  { "action": "move", "date": "2026-12-03", "detail": "ACME-42" },
  { "action": "comment", "date": "2026-12-03", "detail": "ACME-40", "url": "https://tracker.example.com/ACME/issue/ACME-40#comment-1" },
  { "action": "comment", "date": "2026-12-03", "detail": "ACME-P1" },
  { "action": "status", "date": "2026-12-03", "detail": "Canceled" }
]
```
