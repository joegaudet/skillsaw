# The round record and the pull request review

The round record is the result of one round: a JSON file that you write.
`npx @skillsaw/cli polish review` makes one GitHub review from it:

- The body: the round table, the gates and the line about the AI agent.
- One inline comment (the call) for each finding on a line of the diff: the pass, the
  severity, the metric ID and the finding.
- One reply (the response) to each inline comment: the remediation and the state.

The CLI resolves the thread of each fixed or accepted finding. A thread that is not fixed
stays open. The reviews of all rounds are the review record of the pull request.

## Rules for the text

- Write in ASD-STE100 Simplified Technical English.
- Write each finding and each remediation in your own words. Do not paste the output of a
  tool, a command or a log. Do not paste text from a file or from another person.
- Give `file` for each finding. Give `line` when the finding is on one line, so that it is an
  inline comment. The line is a line of the pull request head after the push of the round.
- One finding is one entry, with one exception: put the broken limits of one function in one
  entry. Name each metric ID and its value, for example "`parse` breaks CQ-CC (19), CQ-FLOC
  (71) and CQ-NEST (6)".
- A remediation says what you changed. With no change: "None." The
  review does not show "None.": it shows the state and the reason.
- Write each `reason` as a full sentence with a capital letter, for example "Below the level of
  this round." The reply shows it as a paragraph of its own.
- Give counts for the gates (passed, failed). Do not paste the gate output.

## The record

Write it to `.skillsaw/polish/<branch-slug>/round-<n>.record.json`.

| Field      | Contents                                                                                                                                                             |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `round`    | The round number.                                                                                                                                                    |
| `rounds`   | Optional. The round limit when a loop runs.                                                                                                                          |
| `level`    | `low`, `medium` or `high`.                                                                                                                                           |
| `commit`   | The short SHA of the commit of the round, or `null` when the round changed nothing or did not commit.                                                                |
| `head`     | The full SHA of the pull request head after the push (`git rev-parse HEAD`).                                                                                         |
| `score`    | Optional. `{ "before", "after" }`: `score.after` of step 4 and the score of the report of step 7. A round compares two heads; do not use `score.before` of the JSON. |
| `gates`    | `[{ "command", "result" }]`, for example `{ "command": "pnpm test", "result": "212 passed, 0 failed" }`.                                                             |
| `report`   | Optional. The claude.ai link of the quality report of the round (`published` in `tree.json`), else its path.                                                         |
| `notes`    | Optional. Lines in your own words, for example the stop line of `polish-loop`.                                                                                       |
| `passes`   | One `{ "pass", "checked" }` for each pass. `checked` says what the pass read and checked; necessary for a pass with no finding (`stack-and-verify.md`). |
| `guides`   | The paths that `polish guides` printed: the review guides that the code-review pass read. `polish review` refuses a record that does not list each guide of the diff. The body names them. |
| `verify`   | Optional. `{ "by", "result", "notes" }`: the result of the verify phase. `result` is `confirmed` or `corrected`. |
| `findings` | A list. Each finding has `pass`, `severity`, `file`, `finding`, `remediation`, `state`, and optionally `id`, `line`, `reason` and `sha`.                              |

| Finding field | Contents                                                                 |
| ------------- | ------------------------------------------------------------------------ |
| `pass`        | `Simplify`, `Code quality`, `Code review` or `Security review`.          |
| `severity`    | `Critical`, `Important` or `Nit`.                                        |
| `id`          | Optional. The metric ID, for example `CQ-CC`.                            |
| `state`       | `fixed`, `accepted` (in `accepted.json`) or `not-fixed`.                 |
| `reason`      | Necessary for `accepted` and `not-fixed`, for example "below the level". |
| `sha`         | Optional. The SHA of the fix. Absent: `commit`.                          |
| `anchor`      | Optional. `{ "symbol", "snippet" }`: the function and a short unique part of the line. `polish remap` uses it after a rebase. |

Do not add a finding that an earlier round accepted. Give their count in `notes`.

```json
{
  "round": 2,
  "rounds": 5,
  "level": "medium",
  "commit": "3f9c2ab",
  "head": "3f9c2ab0e1d2c3b4a5968778695a4b3c2d1e0f9a",
  "score": { "before": 71, "after": 74 },
  "gates": [{ "command": "pnpm test", "result": "212 passed, 0 failed" }],
  "report": "https://claude.ai/artifact/…",
  "findings": [
    {
      "pass": "Code review",
      "severity": "Important",
      "file": "src/jobs/retry.ts",
      "line": 42,
      "finding": "The retry count does not go back to zero after a success.",
      "remediation": "`finish()` now sets the count to zero. A new test shows the defect.",
      "state": "fixed"
    }
  ]
}
```

## Post it

The CLI checks the record. A bad record exits with code 2 and one message: correct the file.

- **Case (a):** run
  `npx @skillsaw/cli polish review --record <file> --pr <number> --post`. It prints the review
  URL. If GitHub refuses an inline comment, the CLI puts that finding in the body only.
- **Case (b):** run
  `npx @skillsaw/cli polish review --record <file> --base <base> --out .skillsaw/polish/<branch-slug>/round-<n>.json`.
  Write `review.body` of that file to `round-<n>.md`, and print it.

## The body

The CLI writes it. Each location links to its line at `head`, and each SHA to its commit.

```markdown
### 🪚 Polish round 2 of 5 · level medium

Commit: `3f9c2ab`. Quality score: 71 before, 74 after (up).

**🛠️ Fixable at a higher level**

- 🟡 Nit `src/jobs/queue.ts:88` `nextJob` has the same logic as `peek`.

To fix them: `/skillsaw:polish-once level=high`

- 🧹 Simplify: no finding. Checked: the changed functions of `src/jobs/`.
- 📏 Code quality: 1 finding (1 ⏸️).
- 🔍 Code review: 1 finding (1 ✅).
- 🛡️ Security review: no finding. Checked: the new shell calls.

| # | Pass | Severity | Location | Finding | Remediation | State |
|---|------|----------|----------|---------|-------------|-------|
| 1 | 🔍 Code review | 🟠 Important | `src/jobs/retry.ts:42` | The retry count does not go back to zero after a success. | `finish()` now sets the count to zero. A new test shows the defect. | ✅ Fixed in `3f9c2ab` |
| 2 | 📏 Code quality | 🟡 Nit | `src/jobs/queue.ts:88` | `nextJob` has the same logic as `peek`. |  | ⏸️ Not fixed: Below the level of this round. |

2 findings are inline comments on their lines. 0 are only in this table.

The quality report: https://claude.ai/artifact/…

Gates: `pnpm test` 212 passed, 0 failed.

An AI agent wrote this review with the skillsaw `polish-once` skill.
```

The inline comment (the call) and its reply (the response):

```markdown
🔍 **Code review** · 🟠 Important · level medium

The retry count does not go back to zero after a success.
```

```markdown
**✅ Fixed** in `3f9c2ab`

`finish()` now sets the count to zero. A new test shows the defect.
```

A reply is `**✅ Fixed**`, `**🤝 Accepted**` or `**⏸️ Not fixed**`, then the remediation or
the reason. A finding below the level adds `· 🛠️ level <x> fixes it`. The emoji: 🧹 Simplify,
📏 Code quality, 🔍 Code review, 🛡️ Security review; 🔴 Critical, 🟠 Important, 🟡 Nit.

- The table has 20 rows or fewer, sorted by severity, with the fixed rows first in each
  severity. One line below the table counts the other findings for each severity.
- With no findings, the body says "The four passes found nothing".
- The state is "✅ Fixed in `<sha>`", "✅ Fixed in the working tree", "🤝 Accepted: <reason>" or
  "⏸️ Not fixed: <reason>".

## The last review of a loop

`polish-loop` adds its stop line to `notes` of the last round:

```markdown
The loop stopped after round 3: the round changed nothing.
```
