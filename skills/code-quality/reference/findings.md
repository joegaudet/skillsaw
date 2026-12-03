# The findings file

In the Review role, the agent writes its findings as one JSON file. `quality report` reads the
file, checks it and joins it with the measurement. Each review then has the same shape.

```sh
npx @skillsaw/cli quality report --findings review.json
```

`findings.example.json` in this folder is a full example.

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
| `findings[].line` | no | The line number. Leave it out for a finding on the full file. The report adds the code excerpt from this line. |
| `findings[].evidence` | yes | The tool output, or the value or change that the code permits and that must not occur. Put code in backticks. |
| `findings[].fix` | for `Important` and `Nit` | One sentence. A `Good` finding has no fix. |
| `findings[].measured` | no | The value and the threshold, when a tool measured it: `CC 14 > 10`. |
| `accepted` | no | The findings that the team keeps as they are. See "Accepted findings". |
| `accepted[].id`, `accepted[].file` | yes | The metric ID or the smell, and the path of the file. |
| `accepted[].name` | no | The name of the function, for a limit of a function. Prefer it to `line`: it stays correct when lines move. |
| `accepted[].line` | no | The line number, for a finding with no function name. |
| `accepted[].reason` | yes | One or two sentences: why the code stays as it is. |
| `accepted[].by` | yes | The name of the person who accepted the finding. |
| `commands` | no | Each command that you ran, with a short summary of its output. |
| `interview` | no | Each question and answer of the interview. |
| `interview[].source` | no | Where the answer comes from, as in the interview record of each skillsaw page: `User`, `Code` with the path (`Code: path:line`), the name of a document, or `Assumption` for an answer that you chose with no question. The default is `User`. A file of an earlier version has `"assumed": true`: the report reads it as `Assumption`. |
| `owner` | no | The owner in the header of the report. The default is the git user. |

## Rules

- A finding with no evidence is not accepted.
- Put the first fix to do first in each level. The report keeps your order in each level.
- The report adds each broken limit of the measurement as an `Important` finding. When your
  file has an `Important` or `Nit` finding with the same `id`, `file` and `line`, the report
  uses yours.
- A `Good` finding never replaces a measured limit. If a `Good` finding has the `id`, the
  `file` and the `line` of a broken limit, the report shows the two findings. To keep the
  code of a broken limit, accept the limit (see "Accepted findings"): it then shows as
  accepted, and it stays in the report. For praise, use the name of the smell as the `id`,
  not the metric ID.
- A finding of a linter rule that skillsaw adds, and that the linter config of the repo does not
  enable, is a `Nit`. Its evidence says "Rule from skillsaw, not from the repo config."
- The command stops with exit code 2 and one message when the file is not correct.
- `--findings` takes a path in the repo or an absolute path. Do not commit the findings file.

## Accepted findings

A broken limit is an `Important` finding. Sometimes the correct decision is to keep the code:
the complexity is part of the problem, or a rule of the repo permits it. Then accept the
finding. Do not change its level to `Nit` to hide it.

- An entry of `accepted` applies to each finding with the same `id` and `file`. With `name`,
  it applies only to that function. With `line` and no `name`, it applies only to that line.
  With neither, it applies to each finding of that `id` in the file.
- It applies to a measured limit and to a finding of your `findings` list. A `Good` finding
  cannot be accepted.
- The report shows the finding as "Accepted", with the reason and the name in `by`. The
  finding is not in the counts of `Important` and `Nit`. The summary and the history have a
  count of the accepted findings.
- The code of an accepted finding stays in the health and in the count of the broken limits.
  The number does not lie.
- `reason` and `by` are necessary. The command stops when one is absent.
- The same list can be in its own file, as `{ "accepted": [ … ] }`. Give it with
  `quality report --accepted <file>`. The polish skills keep that file in
  `.skillsaw/polish/<branch-slug>/accepted.json`, so that the next round does not try to fix
  the same finding again.
