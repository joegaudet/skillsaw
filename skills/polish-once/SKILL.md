---
name: polish-once
description: Run one polish round on the current diff (simplify, code quality, code review, security review), fix each actionable finding, and optionally post one review on the pull request, with each finding inline and a reply with its remediation, or write it to a file. Use for one quick pass before or after a pull request; use polish-loop to repeat until the diff is stable.
argument-hint: "[level=low|medium|high] [comments=yes|no] [base=REF] [pr=NUMBER]"
---

# Polish once

**Language and rules.** Write in ASD-STE100 (`simplified-technical-english.md`). Find each named rule in `.claude/rules/`, `.agents/rules/` or `${CLAUDE_PLUGIN_ROOT}/rules/`, in that order.

One round has four passes in a fixed order. Fix the findings of each pass before the next
pass. In `reference/`,
`interview.md` has the questions, `passes.md` the method of each pass, the severities and the
levels, `round-comment.md` the round record and the review, and `stack-and-verify.md` the
verify phase, stacks and the review account.

## Safety rules

`polish-loop` and `pr` use these rules too.

- Do not commit on the default branch. If the current branch is the default branch, stop.
- Do not use `--no-verify`. Do not use `git add .` or `git add -A`: stage each path by name.
- Do not force-push, except the rebase of a stack (`stack-and-verify.md`). Do not amend a
  commit that is on the remote. Do not merge.
- Fix the cause of a finding. Do not suppress it (`@ts-ignore`, `# type: ignore`, a lint
  disable comment, a skipped test, a wider type).
- Change only the files of the diff, unless a fix needs a different file.
- With `comments=no`, do not commit and do not push.
- Do not push to a remote that is not a GitHub host, unless the user asks.

## Arguments and config

| Argument   | Values                  | Default                                                         |
| ---------- | ----------------------- | --------------------------------------------------------------- |
| `level`    | `low`, `medium`, `high` | `polish.level`, else `medium`                                   |
| `comments` | `yes`, `no`             | `polish.comments`, else `no`                |
| `base`     | A git ref               | The pull request base, else `pr.base`, else the default branch |
| `pr`       | A pull request number   | The pull request of the branch, in case (a)                     |

The agent reads the keys from `.skillsaw/config.json`; the CLI does not. `polish.rounds` is
the round limit of `polish-loop`. `polish.gates` is a list of gate commands.

## Two cases: GitHub or not

Find the case before the interview, and tell the user.

- **(a)** `gh --version` works, `git remote get-url origin` is a GitHub host, and
  `gh pr view` finds a pull request. `comments=yes` makes one commit, pushes it and posts the
  review.
- **(b)** Any test of (a) fails. `comments=yes` makes one commit, and writes the review to
  `.skillsaw/polish/<branch-slug>/round-<n>.json` and `round-<n>.md`. Push only to a GitHub host.

`<branch-slug>` is the branch name, with `-` for each character that is not a letter, a digit,
`.`, `_` or `-`. `<n>` is the round number, or with no loop the first free number.

`.skillsaw/polish/` is for the user to commit or ignore. Do not stage it or add it to
`.gitignore`. Before the first file there, add `.skillsaw/polish/` to the ignore file of the
formatter (for example `.prettierignore`), if one exists. Tell the user, and commit that file
with the round.

## Steps

### 1. Interview

Do the interview as `skillsaw-interviews.md` says, with `reference/interview.md`. An argument
or a config value answers its question. When a caller gives the arguments, ask nothing.

### 2. Check the scope

1. Find the base. The default branch is `git symbolic-ref --short refs/remotes/origin/HEAD`,
   not always `main`.
2. With `pr`, if `git rev-parse HEAD` is not the head of that pull request, stop and tell the
   user to check out the branch.
3. Tell the user the counts of `git diff --shortstat <base>...HEAD` and `git status --short`.
4. If the diff is empty, use the first of `origin/main`, `origin/master`, `main` and `master`
   that gives a diff, and tell the user. If none does, stop.
5. If the diff is much larger than the work of the branch, stop: the base is wrong.
6. Record `git rev-parse HEAD` and `git diff`.

### 3. Simplify pass

Steps 3, 5 and 6 use the built-in command of the agent only when "Built-in commands" in
`reference/passes.md` permits it. If not, follow the section of the pass there. Here, the
command is `/simplify` (Claude Code). Give each finding a severity, and fix the findings that
the level includes.

### 4. Code-quality pass

Follow the Review role of the `code-quality` skill, with no questions.

1. When no other tool writes files, run
   `npx @skillsaw/cli quality measure --json --base <base>`. Record `score.after` as the score
   before the round (`null`: not measured). If `warnings` is not empty, find the cause and
   measure again. If `polish-loop` gives you a JSON, use it instead.
2. Read `.skillsaw/polish/<branch-slug>/accepted.json`, if it exists.
3. Write the findings file to a temporary folder, as `code-quality/reference/findings.md`
   says.
4. Fix each finding, and each entry of `violations`, that the level includes and that is not
   accepted. A violation is `Important`; with `skillsawRule`, it is `Nit`. A `Good` finding
   needs no fix.

If the command is not available, tell the user and skip this pass.

#### Accepted findings

When the correct decision is to keep the code of an `Important` or `Nit` finding, accept it.
Do not leave it open, and do not change its level.

- The reason must be one that a reviewer can check: the complexity is part of the problem, a
  rule of the repo permits the code, or the fix makes the code harder to read. "No time" is
  not a reason.
- Add `{ "id", "file", "name", "reason", "by" }` to the `accepted` list of `accepted.json`
  (`code-quality/reference/findings.md`). `by` is the name of the user who decided, or
  "AI agent (polish-once)".
- The round record shows "Accepted: <reason>". To refuse it, the user removes the entry.
- Do not fix an accepted finding in a later round.

### 5. Code-review pass

1. Run `npx @skillsaw/cli polish guides --base <base>` (or `--pr <n>`). It prints each review
   guide of the diff: the `REVIEW.md` of the root and of each folder above a changed file. Read
   each guide.
2. The command is `/code-review <level>`. Fix each real finding that the level includes.
3. The command can miss a rule of a guide. Check the diff against each rule of each guide. A
   break is `Important`, unless the guide gives a different level.
4. Put their paths in `guides` of the round record. `polish review` refuses a record
   that does not list each guide of the diff.

### 6. Security-review pass

The command is `/security-review`. Fix each actionable finding that the level includes.

For steps 3 to 6: a fix that changes behaviour gets a test first, and the test must fail
before the fix. A refactor needs no new test; the current tests must pass.

### 7. Gates, then the report

Run the gates: `polish.gates`, else the commands of the agent instructions, manifest scripts
or CI config. Fix the cause of each failure and run the gate again. Record the pass and fail
counts.

If step 4 ran, build the report when each gate has stopped, so that it shows the committed
code:

1. Write the findings file again with the open findings only.
2. Run
   `npx @skillsaw/cli quality report --base <base> --findings <file> [--accepted .skillsaw/polish/<branch-slug>/accepted.json] --out <dir>`.
   `<dir>` is a new temporary folder outside the repo (`mktemp -d`). The CLI writes
   `<dir>/index.html` and one point in `.skillsaw/quality-history.json`. The repo gets no
   report page.
3. Record the score after the round: the number after the arrow in the health line, or the
   only number. Put each `Warning:` line in the round record.
4. Read the page, then publish it as a new claude.ai artifact (for example with the `Artifact`
   tool of Claude Code). The `report` of the round record is the link. The review links the
   report; it does not hold the report. Do not run the publish procedure of the knowledge
   base. If the agent has no tool that publishes a page, leave `report` out, and add a line to
   `notes` that says the round has no report link.

A round saves exactly one report. At other times, use `quality measure --json` or
`quality report --no-save`.

### 8. Round record

Write the JSON record as `reference/round-comment.md` says, in your own words, in STE. Do not
paste tool output. `polish review` refuses a record whose text fails `prose check`. Add `passes` and the `anchor` of each finding. Then do the verify phase of
`reference/stack-and-verify.md`.

### 9. Commit and review (only with `comments=yes`)

If the round changed files:

1. Stage the changed paths by name and make one commit, in the style of
   `git log --oneline -10`. Stage `.skillsaw/quality-history.json` only if git tracks it.
   Never stage the report page: the link is the record.
2. If the remote is a GitHub host, run `git push`; if it fails, stop and tell the user. Else
   tell the user that the commit is local.
3. Put the short SHA into `commit`.

Then put `git rev-parse HEAD` into `head`. In a loop, add the stop line of `polish-loop` to
`notes`. Give the review, also for a round that found
nothing, as "Post it" in `reference/round-comment.md` says. Case (a): `polish review --post`. Case (b):
`polish review --out`, then `round-<n>.md`; give the user the paths.

## Result

- The round record.
- `changed`: yes or no, against step 2. Do not count the files of `quality report` or of
  `.skillsaw/polish/`.
- The score before and after, and the report link.
- The findings not fixed, with reasons, and the accepted findings.
- Case (a): the review URL. Case (b): the paths of the review, and if the commit is pushed.
- With `comments=no`: a note that nothing is committed.
- Each assumption that you made with no question.
