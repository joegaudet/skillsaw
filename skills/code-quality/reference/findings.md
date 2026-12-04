# The findings file

In the Review role, write the findings as one JSON file for
`npx @skillsaw/cli quality report --findings <file>`. `findings.example.json` is a full
example.

## Schema

```json
{
  "owner": "Name of the author of the report",
  "findings": [
    {
      "id": "SM-RULE",
      "level": "Important",
      "file": "src/orders/retry.ts",
      "line": 57,
      "measured": "CC 14 > 10",
      "evidence": "`order.status = 'retrying'` sets the field of a machine with no event.",
      "fix": "Add a `retry` transition to the machine and send the event."
    }
  ],
  "accepted": [
    {
      "id": "CQ-CC",
      "file": "src/orders/parse.ts",
      "name": "parseToken",
      "reason": "The function has one branch for each token type. A table makes it harder to read.",
      "by": "Ana Diaz"
    }
  ],
  "commands": [{ "command": "npx @skillsaw/cli quality measure", "result": "1 limit broken" }],
  "interview": [
    { "question": "Which base?", "answer": "origin/main", "source": "Code: `.github/workflows/ci.yml:12`" }
  ]
}
```

| Field | Necessary | Contents |
|-------|-----------|----------|
| `findings` | yes | A list. Use `[]` for no finding. |
| `findings[].id` | yes | The metric ID (`CQ-CC`, `SM-RULE`), or the name of the smell (`Feature Envy`). |
| `findings[].level` | yes | `Important`, `Nit` or `Good`. |
| `findings[].file` | yes | The path of the file, relative to the repo root. |
| `findings[].line` | no | The line of the code excerpt. Leave it out for a finding on the full file. |
| `findings[].evidence` | yes | The tool output, or the bad value or change that the code permits. Code in backticks. |
| `findings[].fix` | for `Important` and `Nit` | One sentence. A `Good` finding has no fix. |
| `findings[].measured` | no | The value and the threshold, when a tool measured it: `CC 14 > 10`. |
| `accepted` | no | See "Accepted findings". |
| `accepted[].id`, `accepted[].file` | yes | The metric ID or the smell, and the path of the file. |
| `accepted[].name` | no | The function, for a function limit. Prefer it to `line`: lines move. |
| `accepted[].line` | no | The line number, for a finding with no function name. |
| `accepted[].reason` | yes | One or two sentences: why the code stays as it is. |
| `accepted[].by` | yes | The name of the person who accepted the finding. |
| `commands` | no | Each command that you ran, with a short summary of its output. |
| `interview` | no | Each question and answer of the interview. |
| `interview[].source` | no | `User` (the default), `Code: path:line`, the name of a document, or `Assumption` for an answer with no question. The old `"assumed": true` reads as `Assumption`. |
| `owner` | no | The owner in the report header. The default is the git user. |

## Rules

- A finding with no evidence is not accepted.
- In each level, put the first fix to do first. The report keeps your order.
- The report adds each broken limit as an `Important` finding. Add one only with a better reason
  or fix: an `Important` or `Nit` finding with the same `id`, `file` and `line` replaces it.
- A `Good` finding never replaces a measured limit; the report shows the two. To keep the code
  of a broken limit, accept it. For praise, use the smell name as the `id`. Do not use the metric ID.
- A finding of a linter rule that skillsaw adds and the repo ESLint config does not enable is a
  `Nit` ("A skillsaw rule that the repo config does not set"). Other linters give `Important`.
- Findings of one rule on overlapping lines are one finding.
- A file that is not correct stops the command with exit code 2 and one message.
- `--findings` takes a repo or absolute path. Do not commit the findings file.

## Accepted findings

When the complexity is part of the problem, or a repo rule permits it, accept the finding. Do
not change its level to `Nit` to hide it.

- An entry applies to the findings with its `id` and `file`: only that function with `name`,
  only that line with `line` and no `name`, else each finding of that `id` in the file.
- It applies to a measured limit or to your finding, never to a `Good` finding.
- The report shows it as "Accepted" with `reason` and `by`, outside the `Important` and `Nit`
  counts. The summary and the history count the accepted findings.
- Its code stays in the health and in the count of the broken limits.
- `reason` and `by` are necessary. The command stops when one is absent.
- The list can be in its own file, `{ "accepted": [ … ] }`, for `quality report --accepted
  <file>`. The polish skills keep it in `.skillsaw/polish/<branch-slug>/accepted.json`, so the
  next round does not fix the same finding again.
