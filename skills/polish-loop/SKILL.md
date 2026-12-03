---
name: polish-loop
description: Repeat polish-once on the current diff until a round changes nothing, the quality score does not increase, or the loop is at the round limit of the interview. Use when you want to polish a change until it is stable.
argument-hint: "[rounds=N] [level=low|medium|high] [comments=yes|no] [base=REF] [pr=NUMBER]"
---

# Polish loop

**Language.** Write all text that this skill makes in ASD-STE100 Simplified Technical English
(`simplified-technical-english.md`).

**Rules.** This skill names each rule by its file name. Find the file in `.claude/rules/`, then
`.agents/rules/`, then `${CLAUDE_PLUGIN_ROOT}/rules/` (the skillsaw plugin of Claude Code).

This skill runs the `polish-once` skill one time for each round. It does not have its own
passes: read `polish-once` and follow it for each round. The safety rules of `polish-once`
apply to each round.

## Arguments

| Argument | Values | Default |
|----------|--------|---------|
| `rounds` | A number, 1 or more | `polish.rounds` in the config, else 5 |
| `level`, `comments`, `base`, `pr` | As in `polish-once` | As in `polish-once` |

The two cases of `polish-once` ("Two cases: GitHub or not") apply to each round. In case (b),
with `comments=yes`, each round writes its comment to
`.skillsaw/polish/<branch-slug>/round-<n>.md`, where `<n>` is the round number of the loop.

## Steps

### 1. Interview

Do the interview as `skillsaw-interviews.md` says. The question bank is `reference/interview.md`.
Ask one time, before round 1. An argument on the command line, or a value in the config, answers its
question. When a caller (`pr`) gives the arguments, ask nothing.

### 2. Baseline

Do the scope check of `polish-once` (its step 2) one time. It also finds a different base
when the first base is the commit of `HEAD`. Give that base to each round. Then measure the quality score
before round 1:

```bash
npx @skillsaw/cli quality measure --json --base <base>
```

The quality score is `score.after` in the JSON: the health of the change, from 0 to 100. Record
it. If the command is not available or the score is `null`, tell the user. The loop then does
not use the score condition.

- Run the measurement when no gate and no other tool writes files in the repo. If `warnings`
  in the JSON is not an empty list, find the cause and measure again.
- Give this JSON to round 1. Round 1 then does not measure again in its step 4.
- `score.before` in the JSON is the health at the base. It is the same number in each round,
  because the base and the set of changed files are the same. The loop does not use it.

### 3. Rounds

For each round, from 1 to `rounds`:

1. Run `polish-once` with `level`, `comments`, `base` and `pr`. Give it the round number and
   the round limit for the heading of its record. It does not ask questions.
2. Read its result: `changed`, and the quality score before and after the round. The score
   before a round is the score after the round before it, or the baseline for round 1.
3. Stop the loop at the first condition that is true, in this order:

| Condition | Test | Outcome |
|-----------|------|---------|
| Stable | The round changed no file. | `STABLE` |
| Score | The round changed files, and the score after the round is not higher than the score before it. | `SCORE` |
| Limit | The round number is equal to `rounds`. | `LIMIT` |

If no condition is true, start the next round. Do not run more rounds than `rounds`.

Each round saves exactly one quality report and one history point, in step 7 of
`polish-once`: after its fixes and its gates. The loop itself saves no report. A loop of 3
rounds thus adds 3 report folders (`docs/quality/<date>-<branch-slug>`, `-02`, `-03`, after
the reports that are there) and 3 history points. The page of each round shows the code of
the commit of that round.

`.skillsaw/polish/<branch-slug>/accepted.json` has the findings that the user or a round
accepted. Each round reads it, so a round does not try to fix a finding that an earlier round
accepted.

With `comments=yes`, add the stop line to the comment of the last round
(`polish-once/reference/round-comment.md`). In case (b), add it to the file of the last round.

## Result

- The outcome and the condition that stopped the loop, in one sentence. For example:
  "The loop stopped after round 3: the quality score did not increase (74, then 74)."
- For each round: the number of findings, the number that the round fixed, the score and the
  commit SHA, if the round made one.
- The findings that are not fixed, each with its `path:line` and the reason.
- The findings that the rounds accepted, each with its reason, and the path of `accepted.json`.
- The gate commands of the last round, with the pass and fail counts.
- For `LIMIT` and `SCORE`: a recommended next step.
- With `comments=no`: a note that nothing is committed.
- With `comments=yes` in case (b): the paths of the comment files in `.skillsaw/polish/`, and
  a note that the user can commit or ignore that folder.
- Each assumption that you made with no question.
