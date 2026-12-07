# The round record and the pull request review

The round record is the result of one round: a JSON file that you write.
`npx @skillsaw/cli polish review` makes one GitHub review from it:

- The body, in the order and the words of the quality report, with or without a published
  report. The notes, the guides, the gates and the verify result are in one `<details>` block.
- One inline comment (the call) for each finding on a line of the diff.
- One reply (the response) to each inline comment: the state and the remediation.

The CLI resolves no thread, so each finding stays open on the pull request.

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
  this round." The reply shows it after the state.
- Give counts for the gates (passed, failed). Do not paste the gate output.

## The record

Write it to `.skillsaw/polish/<branch-slug>/round-<n>.record.json`. `<branch-slug>` is the
branch name, with `-` for each character that is not a letter, a digit, `.`, `_` or `-`. `<n>`
is the round number, or with no loop the first free number. That folder is for the user
to commit or ignore: do not stage it or add it to `.gitignore`. Before its first file, add it
to the ignore file of the formatter (for example `.prettierignore`), if one exists. Tell the
user, and commit that file with the round.

| Field      | Contents                                                                                                                                                             |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `round`    | The round number.                                                                                                                                                    |
| `rounds`   | Optional. The round limit when a loop runs.                                                                                                                          |
| `level`    | `low`, `medium` or `high`.                                                                                                                                           |
| `commit`   | The short SHA of the commit of the round, or `null` when the round changed nothing or did not commit.                                                                |
| `head`     | The full SHA of the pull request head after the push (`git rev-parse HEAD`).                                                                                         |
| `score`    | Optional. `{ "before", "after" }`: `score.after` of step 4 and the score of the report of step 8. A round compares two heads; do not use `score.before` of the JSON. |
| `gates`    | `[{ "command", "result" }]`, for example `{ "command": "pnpm test", "result": "212 passed, 0 failed" }`.                                                             |
| `report`   | Optional. The claude.ai link of the quality report, or with `report=repo` its page key (`quality/<folder>`). The header table, the line `The quality report:` after it and the AI line link it. |
| `notes`    | Optional. Lines in your own words for the report, for example why two scores do not compare.
| `stop`     | Optional. The stop line of `polish-loop`, for example "The loop stopped after round 3: the round changed nothing." The Health section shows it.             |
| `passes`   | One `{ "pass", "checked" }` for each pass. `checked` says what the pass read and checked; necessary for a pass with no finding (`stack-and-verify.md`). |
| `guides`   | The paths that `polish guides` printed: the review guides that the code-review pass read. `polish review` refuses a record that does not list each guide of the diff. The details block names them. |
| `verify`   | Optional. `{ "by", "result", "notes" }`: the result of the verify phase. `result` is `confirmed` or `corrected`. |
| `reviewer`, `authors` | Optional. The lab of steps 5 and 6, and the author labs (`cross-lab-review.md`). |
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

Put each explanation in `notes`. The report shows it.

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

The CLI writes it. Its first line is the hidden polish marker for review apps:
`<!-- skillsaw:polish {"round":2,"report":"quality/<folder>"} -->`, with `report` only for a page
key. A page key links its page in the bundle, else under `tracker.pagesUrl`, else shows its
path. Each location links to its line at `head`, and each SHA to its commit.
The crumbs and the history come from the ladder of the branch in `docs/tree.json`. The base is
`--base`, else the base of the last quality report of the branch.

```markdown
### 🪚 Polish round 2 of 5 · level medium

<sub>Jobs › Retry of failed jobs › PRD › WI-3 › #7 › Round 2</sub>

| Status | Health | Commit | Base | Date | Report |
|--------|--------|--------|------|------|--------|
| ▲ UP · 74 | 71 → 74 | `3f9c2ab` | `main` at `118c42c5b` | 2026-12-02 | [Round 2](https://claude.ai/artifact/…) |

#### Health

**71 → 74** (▲ UP, +3). The loop continues: round 3 of 5.

🛠️ 1 Nit is fixable at a higher level: `/skillsaw:polish-once level=high`

#### Passes

| Pass | Result | Checked |
|------|--------|---------|
| 🧹 Simplify | No finding | The round 1 fixes. |
| 📏 Code quality | 1 finding: 1 ⏸️ | The changed functions. |
| 🔍 Code review | 1 finding: 1 ✅ | The retry. |
| 🛡️ Security review | No finding | The new input. |

#### Findings of the round

| # | Severity | Pass | Location | Finding | State |
|---|----------|------|----------|---------|-------|
| 1 | 🟠 Important | 🔍 Code review | `src/jobs/retry.ts:42` 💬 | The retry count does not go back to zero after a success. | ✅ Fixed in `3f9c2ab` |
| 2 | 🟡 Nit | 📏 Code quality | `src/jobs/old.ts:3` | The docstring is not in the package style. | ⏸️ Not fixed: Below the level. · 🛠️ level high |

💬 1 finding is an inline comment on its line. Its reply has the remediation and the reason.

<details><summary>Notes (1) · Review guides (1) · Gates (1) · Verify: confirmed</summary>

#### Notes

- One finding of round 1 is accepted.

…the guides, the gates and the verify result…

</details>

#### History of the branch

Round 1 · 71 ▲ → **Round 2 · 74 ▲** · Knowledge base: WI-3

---

<sub>An AI agent wrote this review with the skillsaw `polish-once` skill. The [quality report](…) also has the metrics by file, the coupling of the modules and the glossary.</sub>
```

The inline comment (the call) and its reply (the response):

```markdown
🟠 **Important** · 🔍 Code review · finding 1 of 2 · round 2 · level medium

The retry count does not go back to zero after a success.
```

```markdown
**State** ✅ Fixed in `3f9c2ab`

**Remediation** `finish()` now sets the count to zero. A new test shows the defect.
```

A metric ID comes after the severity: "🟠 **Important** · `CQ-CC` · 📏 Code quality". A
reply starts with `**State**`: "✅ Fixed in `<sha>`", "🤝 Accepted: <reason>" or "⏸️ Not
fixed: <reason>", and "🛠️ Level <x> fixes it." below the level.

- The table has 20 rows or fewer, by severity. One line names the other findings.
- 💬 marks an inline comment. A finding with no inline comment has its reason and its
  remediation in its row.
