---
name: polish-once
description: Run one polish round on the current diff (simplify, code quality, code review and security review) at the review level of the interview, fix each actionable finding, and optionally post one comment on the pull request, or write it to a file when there is no pull request. Use for one quick pass before or after a pull request; use polish-loop to repeat until the diff is stable.
argument-hint: "[level=low|medium|high] [comments=yes|no] [base=REF] [pr=NUMBER]"
---

# Polish once

**Language.** Write all text that this skill makes in ASD-STE100 Simplified Technical English
(`simplified-technical-english.md`).

**Rules.** This skill names each rule by its file name. Find the file in `.claude/rules/`, then
`.agents/rules/`, then `${CLAUDE_PLUGIN_ROOT}/rules/` (the skillsaw plugin of Claude Code).

One round has four passes, in a fixed order. The skill fixes the findings of each pass before
it starts the next pass. It does not repeat. `polish-loop` calls this skill one time for each
round.

| File | Contents |
|------|----------|
| `reference/interview.md` | The question bank. |
| `reference/passes.md` | The method of each pass, the severities and the review levels. |
| `reference/round-comment.md` | The round record and the pull request comment. |

## Safety rules

- Do not commit on the default branch. If the current branch is the default branch, stop.
- Do not use `--no-verify`. Do not use `git add .` or `git add -A`: stage each path by name.
- Do not force-push. Do not amend a commit that is on the remote. Do not merge.
- Fix the cause of a finding. Do not suppress it (`@ts-ignore`, `# type: ignore`, a lint
  disable comment, a skipped test, a wider type).
- Work only on the current diff. Do not change files that the diff does not touch, unless a
  fix needs it.
- With `comments=no`, do not commit and do not push. The user reviews the working tree.
- Do not push to a remote that is not a GitHub host, unless the user asks.

## Arguments

| Argument | Values | Default |
|----------|--------|---------|
| `level` | `low`, `medium`, `high` | `polish.level` in the config, else `medium` |
| `comments` | `yes`, `no` | `polish.comments` in the config, else `no` |
| `base` | A git ref | The base of the pull request, else `pr.base` in the config, else the default branch |
| `pr` | A pull request number | The pull request of the current branch, in case (a) |

The config is `.skillsaw/config.json` in the host repo:

```json
{
  "polish": {
    "level": "medium",
    "rounds": 5,
    "comments": false,
    "gates": ["pnpm test", "pnpm typecheck"]
  }
}
```

| Key | Meaning |
|-----|---------|
| `polish.level` | The default review level. |
| `polish.rounds` | The default round limit of `polish-loop`. |
| `polish.comments` | `true`: each round posts a comment on the pull request. |
| `polish.gates` | The gate commands of the repo. If the key is absent, find the commands (step 7). |

The CLI does not read the `polish` and `pr` keys. The agent reads them from the file.

## Two cases: GitHub or not

Find the case before the interview, and tell the user which case applies. `polish-loop` and
`pr` use the same two cases.

| Case | Test | What `comments=yes` does |
|------|------|--------------------------|
| (a) | `gh` is present (`gh --version`), the remote is a GitHub host (`git remote get-url origin`), and the branch has a pull request (`gh pr view`). | The round makes one commit, pushes it and posts the comment on the pull request. |
| (b) | `gh` is absent, or the remote is not a GitHub host, or no pull request can open, or the branch has no pull request. | The round makes one commit. It writes the comment text to `.skillsaw/polish/<branch-slug>/round-<n>.md` and also prints it. |

- `<branch-slug>` is the branch name, with `-` for each character that is not a letter, a
  digit, `.`, `_` or `-`.
- `<n>` is the round number. With no loop, use the first number that has no file.
- In case (b), push the commit only when the remote is a GitHub host. Do not push to a
  different remote unless the user asks.
- `.skillsaw/polish/` is for the user to commit or to ignore. The skills do not stage it, and
  they do not add it to `.gitignore`.
- A Markdown file in `.skillsaw/polish/` can fail the format gate of the repo (for example
  `prettier --check .`). Before you write the first file there, add the line `.skillsaw/polish/`
  to the ignore file of the formatter, when the repo has one (`.prettierignore`,
  `.biomeignore`, or the `ignore` list of the formatter config). This is the same step as
  the folders rule of `skillsaw-interviews.md` has for the artifact folders. Tell the user,
  and put the changed ignore file in the commit of the round.
- `.skillsaw/polish/<branch-slug>/accepted.json` has the findings that the user or a round
  accepted, with a reason. See "Accepted findings".
- `comments=no` is the same in the two cases: no commit, no push, no comment.

## Steps

### 1. Interview

Do the interview as `skillsaw-interviews.md` says. The question bank is `reference/interview.md`.
An argument on the command line, or a value in the config, answers its question: do not ask it.
When a caller (`polish-loop` or `pr`) gives the arguments, ask nothing.

### 2. Check the scope

1. Find the base (see "Arguments"). The default branch is
   `git symbolic-ref --short refs/remotes/origin/HEAD`. Do not assume `main`.
2. With a `pr` argument, make sure that `git rev-parse HEAD` is the head commit of that pull
   request. If it is not, stop and tell the user to check out the branch.
3. Run `git diff --shortstat <base>...HEAD` and `git status --short`. Tell the user the number
   of files and lines.
4. If `git rev-parse <base>` is the commit of `git rev-parse HEAD`, or the diff is empty, the
   base is wrong. Do not stop yet. Try `origin/main`, `origin/master`, `main` and `master`,
   in this order. Use the first ref that exists and that gives a diff. Tell the user which
   base you use and why.
5. If none of the four gives a diff, stop. Tell the user that the branch has no change
   against each base that you tried.
6. If the diff is much larger than the work of the branch, stop: the base is wrong.
7. Record the state of the tree (`git rev-parse HEAD` and `git diff`), so that you can tell at
   the end if the round changed something.

### 3. Simplify pass

Use the built-in command of the agent for this pass (in Claude Code: `/simplify`) only when
"Built-in commands" in `reference/passes.md` permits it. If not, follow "Simplify" in
`reference/passes.md`. Give each finding a severity, and apply the fixes that the level
includes.

### 4. Code-quality pass

This pass is the Review role of the skillsaw `code-quality` skill. Follow that role, with the
base of step 2. It asks no questions here. This step builds no report: step 7 builds the
report of the round, after the fixes and the gates.

1. Measure the diff. Do this when no gate and no other tool writes files in the repo:

   ```bash
   npx @skillsaw/cli quality measure --json --base <base>
   ```

   The quality score is the health of the change: `score.after` in the JSON. Record it as the
   score before the round. `null` tells you that the score is not measured. If `warnings` is
   not an empty list, find the cause and measure again. When `polish-loop` gives you the JSON
   of its baseline or of the round before, read that JSON and do not measure again.
2. Read `.skillsaw/polish/<branch-slug>/accepted.json`, if it is there.
3. Write the findings file as `code-quality/reference/findings.md` says: one JSON object with
   a `findings` list. Each finding has `id`, `level`, `file`, `evidence` and `fix`. Write the
   file to a temporary folder, not into the repo.
4. Fix each finding of your file, and each entry of `violations` in the JSON, that the level
   includes and that is not accepted. A violation is `Important`. A violation with
   `skillsawRule` is `Nit`: the linter config of the repo does not have that rule.

The levels of the report are the severities of this skill: `Important` is Important and `Nit`
is Nit. A `Good` finding needs no fix. The report has no Critical level.

If the command is not available, tell the user, skip this pass and continue.

#### Accepted findings

A broken limit is an `Important` finding, and the level `medium` fixes each one. When the
correct decision is to keep the code, accept the finding. Do not leave it open, and do not
change its level.

- Accept a finding only with a reason that a reviewer can check: the complexity is part of
  the problem, a rule of the repo permits the code, or the fix makes the code harder to read.
  "No time" is not a reason.
- Add the entry to `.skillsaw/polish/<branch-slug>/accepted.json`:

  ```json
  {
    "accepted": [
      {
        "id": "CQ-CC",
        "file": "src/parse.ts",
        "name": "parseToken",
        "reason": "One branch for each token type. A table makes it harder to read.",
        "by": "Ana Diaz"
      }
    ]
  }
  ```

  `code-quality/reference/findings.md` gives the fields. `by` is the name of the user when
  the user made the decision. When you made it, write "AI agent (polish-once)".
- The round record shows each accepted finding with the state "Accepted: <reason>", so that
  the user can refuse it. To refuse it, the user removes the entry.
- A finding in the file is not open in the next rounds. Do not try to fix it again.

### 5. Code-review pass

Use the built-in command of the agent (in Claude Code: `/code-review <level>`) only when
"Built-in commands" in `reference/passes.md` permits it. If not, follow "Code review" in
`reference/passes.md`. Fix each finding that is real and that the
level includes.

### 6. Security-review pass

Use the built-in command of the agent (in Claude Code: `/security-review`) only when
"Built-in commands" in `reference/passes.md` permits it. If not, follow "Security review" in
`reference/passes.md`. Fix each actionable finding that the level
includes.

For steps 3 to 6: a fix that changes behaviour gets a test first. Run the test and make sure
that it fails. Then make the fix. A refactor needs no new test; the current tests must pass.

### 7. Gates, then the report of the round

Run the gate commands of the repo: `polish.gates`, else the commands that the agent
instructions of the repo, its manifest scripts or its CI config give. If a gate fails, fix
the cause and run the gate again. Record each command with its pass and fail counts.

If the code-quality pass ran, build the report now: after the fixes and the gates, from the
tree that the round commits. The page that the round commits then shows the code that the
round commits. Do this when each gate has stopped, because a measurement is not correct
while another tool writes files.

1. Write the findings file again for the state after the fixes: remove each finding that the
   round fixed, and keep each finding that is open.
2. Build the report:

   ```bash
   npx @skillsaw/cli quality report --base <base> --findings <file> [--accepted .skillsaw/polish/<branch-slug>/accepted.json]
   ```

   The command measures, and writes a new page `docs/quality/<date>-<branch-slug>[-NN]/index.html`,
   the index and one point in `.skillsaw/quality-history.json`. It prints the health, the
   counts of the findings, their sources, each warning, the metrics that are not measured,
   and the path of the report.
3. The health line of the summary has the score after the round: the number after the arrow,
   or the only number. Record it. If the summary has a `Warning:` line, the page shows that
   warning too. Put the warning in the round record, and do not build a second report in the
   round.

One round makes exactly one saved report and one history point: the one of this step. At
each other time in the round, use `quality measure --json` or `quality report --no-save`.
They print the same numbers, and they write no page, no index and no history point. The
report of an earlier round, and the report of a review before the polish, stay in their own
folders.

### 8. Round record

Write the round record as `reference/round-comment.md` says. Each finding has its pass, its
severity, a `path:line` pointer, the finding, the remediation and its state. Write each
finding and each remediation in your own words. Do not paste tool output or log lines.

### 9. Commit and comment (only with `comments=yes`)

Do items 1 to 3 only if the round changed files.

1. Stage the changed paths by name and make one commit for the round. Use the commit message
   style of the repo (`git log --oneline -10`). Stage the quality report of this round (step
   7), the index and `.skillsaw/quality-history.json` only if git tracks the quality folder.
   Stage the ignore file of the formatter if you changed it. Do not stage `.skillsaw/polish/`.
2. In case (a), or in case (b) with a remote that is a GitHub host, run `git push`. If the push
   fails, stop and tell the user. Do not force it. With a different remote, or with no remote,
   do not push: tell the user that the commit is local.
3. Put the short commit SHA into the round record.

Then give the comment, also for a round that found nothing:

- Case (a): write the comment to a temporary file and run
  `gh pr comment <number> --body-file <file>`.
- Case (b): write the comment to `.skillsaw/polish/<branch-slug>/round-<n>.md`. Also print the
  text in a code block. Tell the user the path, and that the user can post the text.

## Result

Give the caller or the user:

- The round record.
- `changed`: yes or no (compare the tree with the record of step 2). Do not count the files
  that `quality report` writes, or the files in `.skillsaw/polish/`.
- With `comments=yes` in case (b): the path of the comment file, and if the commit is pushed.
- The quality score before and after the round, when the code-quality pass ran.
- The findings that you did not fix, each with the reason, and the findings that you accepted.
- The path of the report of the round, when the code-quality pass ran.
- With `comments=no`: a note that nothing is committed.
- Each assumption that you made with no question.
