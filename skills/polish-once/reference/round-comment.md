# The round record and the pull request comment

The round record is the result of one round. With `comments=yes`, the same text is the comment
on the pull request. Together, the comments of all rounds are the review record of the pull
request. In case (b) of `polish-once` (no `gh`, no GitHub host or no pull request), the same
text goes to `.skillsaw/polish/<branch-slug>/round-<n>.md`.

## Rules for the text

- Write in ASD-STE100 Simplified Technical English.
- Write each finding and each remediation in your own words. Do not paste the output of a
  tool, a command or a log. Do not paste text from a file or from another person.
- Point to the source: a `path:line` for each finding, and the short commit SHA of the fix.
- One finding is one row, with one exception: put the broken limits of one function in one
  row. Name each metric ID and its value in the finding, for example "`parse` breaks CQ-CC
  (19), CQ-FLOC (71) and CQ-NEST (6)".
- The table has 20 rows or fewer. Sort the rows by severity: Critical, then Important, then
  Nit. In a severity, put the rows that the round fixed first. When the round has more
  findings, add one line below the table with the count of the rest for each severity and
  the path of the report page of the round, which has each finding.
- A remediation says what you changed, not what you will do.
- Give counts for the gates (passed, failed). Do not paste the gate output.
- Say that an AI agent wrote the comment.

## Template

```markdown
### Polish round 2 of 5 (level: medium)

Commit: `3f9c2ab`. Quality score: 71 before, 74 after (up).

| # | Pass | Severity | Location | Finding | Remediation | State |
|---|------|----------|----------|---------|-------------|-------|
| 1 | Code review | Important | `src/jobs/retry.ts:42` | The retry count does not go back to zero after a success. | `finish()` now sets the count to zero. A new test shows the defect. | Fixed in `3f9c2ab` |
| 2 | Security review | Critical | `src/api/upload.ts:17` | The file name from the request is part of the storage path. | The handler now makes the name from the upload id. | Fixed in `3f9c2ab` |
| 3 | Simplify | Nit | `src/jobs/queue.ts:88` | `nextJob` has the same logic as `peek`. | None. | Not fixed: below the level |

14 more findings are not in the table: 2 Important and 12 Nit. Each one is in the report
`docs/quality/2026-12-02-feat-retry-02/index.html`.

Gates: `pnpm test` 212 passed, 0 failed. `pnpm typecheck` passed.

An AI agent wrote this comment with the skillsaw `polish-once` skill.
```

Leave the line about more findings out when the table has each finding.

## Fields

| Field | Contents |
|-------|----------|
| Heading | The round number, the round limit when a loop runs, and the level. For one round: "Polish round (level: medium)". |
| Commit | The short SHA of the commit of the round. With no commit: "No commit: the round changed nothing" or "Not committed". |
| Quality score | The health of the change now (`score.after`), before and after the round, and the direction between the two (up, same, down). The number before is from the measurement of step 4. The number after is from the report of step 7. A round compares two heads, so it uses `score.after` two times. It does not use `score.before` or `score.direction` of the JSON: they compare the base with the head. Leave the sentence out if the score is not measured. |
| Pass | Simplify, Code quality, Code review or Security review. |
| State | "Fixed in `<sha>`", "Fixed, not committed", "Accepted: <reason>", or "Not fixed: <reason>". "Accepted" is for a finding in `accepted.json` (`polish-once`, "Accepted findings"). Show a finding that an earlier round accepted only in the count below the table. |

## A round with no findings

```markdown
### Polish round 3 of 5 (level: medium)

The four passes found nothing, and the round changed no file. Quality score: 74 (same).

An AI agent wrote this comment with the skillsaw `polish-once` skill.
```

## The last comment of a loop

`polish-loop` adds one line to the comment of its last round, before the last line:

```markdown
The loop stopped after round 3: the round changed nothing.
```
