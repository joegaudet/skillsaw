---
name: code-quality
description: Plan, write and review code in TypeScript, JavaScript, Python, Ruby, Go, Java, Kotlin, C# and Rust with metrics that have IDs and thresholds, open tools that the skillsaw CLI runs on the change, a list of smells, and an interactive HTML quality report. Use when you plan, write or review code, when the user asks for a quality report or "how did quality change", and before a pull request.
---

# Code quality

**Language.** Write all text that this skill makes in ASD-STE100 Simplified Technical English
(`simplified-technical-english.md`).

**Rules.** This skill names each rule by its file name. Find the file in `.claude/rules/`, then
`.agents/rules/`, then `${CLAUDE_PLUGIN_ROOT}/rules/` (the skillsaw plugin of Claude Code).

This skill has three roles: **Plan**, **Code** and **Review**. Each role works in each agent.
The files `agents/quality-planner.md`, `agents/quality-coder.md` and `agents/quality-reviewer.md`
are optional subagents for Claude Code. They only refer to this skill.

All quality output is advice. Nothing in this skill is a gate, and nothing blocks a commit.

## 1. Interview

Do the interview as `skillsaw-interviews.md` says. The question bank is `reference/interview.md`.
Do it before the work.

- Read the request, the diff, `.skillsaw/config.json` and the output of
  `npx @skillsaw/cli quality doctor` first.
- When a caller (for example `polish-once`) gives the role and the base, ask nothing.
- Record each question, each answer and each assumption. In the Review role, put them in the
  `interview` list of the findings file, so that the report shows them.

## 2. Rules first

The skillsaw rules are higher than this skill. Before you use a metric, read the rules that
apply to the paths of the task. These apply to most work:

- `state-machines.md`: a status field or a set of dependent flags is an explicit machine.
- `enum-comparisons.md`: compare enum members, not string literals.
- `simplified-technical-english.md`: how to write text for people.

When a rule and a metric do not agree, the rule wins. Say so in the finding. Example: a
transition table can be long, so a long machine file is not a CQ-LOC finding.

If the repo has its own review guide (for example `REVIEW.md` or `CONTRIBUTING.md`), that guide
gives the review levels. This skill does not change them.

## 3. Metrics

Each metric has one ID. Use the ID in each finding.

**The ratchet.** Each threshold applies to new or changed code only. Do not report old code that
the change does not touch. A finding is a limit that the change broke or made worse.

The two tables come from `packages/cli/assets/quality/metrics.json` of skillsaw. That file is
the one source of the IDs, the thresholds and the tools, and the CLI reads the same file.

<!-- metrics:start -->
| ID | Metric | Threshold | Measured by |
|----|--------|-----------|-------------|
| CQ-HEALTH | Health | does not go down; 80 or more is healthy | skillsaw, from the lizard values |
| CQ-CC | Cyclomatic complexity of a function | ≤ 10 | lizard (CCN) |
| CQ-FLOC | Code lines of a function | ≤ 50 | lizard (NLOC) |
| CQ-PARAM | Parameters of a function | ≤ 5 | lizard (PARAM) |
| CQ-NEST | Nested control structures of a function | ≤ 5 | lizard -ENS (NS) |
| CQ-BRANCH | Branches, returns and statements of a function | 0 new findings, with the defaults of the linter | the linter of the language |
| CQ-SIMP | Simplification smells | 0 new findings | the linter of the language |
| CQ-LOC | Code lines of a file | a file does not grow past 400 | lizard (file NLOC) |
| CQ-COUP | Coupling: Ce, Ca and instability | instability goes up by no more than 0.05 on a module with 10 or more importers | the dependency tool of the language |
| CQ-LCOM4 | Cohesion of a class | a class does one job | review |
| SM-RULE | State machine rule | 0 new breaks | review, with rules/state-machines.md |
| CQ-ENUM | String comparison where an enum is necessary | 0 new | review, with rules/enum-comparisons.md |
| CQ-N1 | Query count of one request | no growth with the row count | review, and a query count assertion in the tests |
| CQ-COV | Tests for the changed behavior | each change of behavior has a test | review of the diff |

| Language | CQ-CC | CQ-FLOC | CQ-PARAM | CQ-NEST | CQ-LOC | Linter | CQ-COUP |
|----------|-------|---------|----------|---------|--------|--------|---------|
| TypeScript and JavaScript (`typescript`) | 10 | 50 | 4 | 5 | 400 | eslint: CQ-BRANCH, CQ-SIMP | depcruise |
| Python (`python`) | 10 | 50 | 5 | 5 | 400 | ruff: CQ-BRANCH, CQ-SIMP | ruff |
| Ruby (`ruby`) | 10 | 25 | 5 | 5 | 400 | rubocop: CQ-BRANCH, CQ-SIMP | not measured |
| Go (`go`) | 15 | 60 | 5 | 5 | 400 | staticcheck: CQ-SIMP | go |
| Java (`java`) | 10 | 50 | 5 | 5 | 400 | pmd: CQ-BRANCH, CQ-SIMP | not measured |
| Kotlin (`kotlin`) | 15 | 60 | 6 | 5 | 400 | detekt: CQ-BRANCH, CQ-SIMP | not measured |
| C# (`csharp`) | 10 | 50 | 5 | 5 | 400 | dotnet: CQ-SIMP | not measured |
| Rust (`rust`) | 15 | 60 | 7 | 5 | 400 | clippy: CQ-BRANCH, CQ-SIMP | not measured |
<!-- metrics:end -->

Notes on the tables:

- **CQ-NEST** is the count of lizard. In a language with braces, each `else if` adds one level.
- **CQ-BRANCH and CQ-SIMP** count the linter findings on changed lines only. skillsaw applies
  its own list of linter rules on top of the linter config of the repo, so that each repo gets
  the same checks. A finding of a rule that the config of the repo does not enable has the
  level `Nit`, not `Important`, and the report says "rule from skillsaw, not from the repo
  config". The lint command of the repo can thus pass while the report shows that finding.
  skillsaw can read the config of ESLint only. For the other linters, each finding is
  `Important`.
- The findings of one rule on lines that overlap are one finding. A chain of nested ternaries
  is one finding, not one for each level.
- **CQ-COUP "not measured"**: no standard tool gives a file graph for that language. Review the
  imports of the diff by hand.
- **CQ-HEALTH** is a score from 0 to 100. Each function metric scores 100 at half of its limit,
  50 at its limit and 0 at two times its limit or more. A function has the score of its worst
  metric. A mean has the code lines of each function as weights. Test files are not in the
  score, and they break no limit.
- **The health before and after.** The health before is the mean of each function, at the
  base, of the product files that the change touches. The health after is the mean of each
  function, now, of the same files and of the new files. One base and one set of changed
  files thus always give the same health before. The ratchet does not apply to the health:
  old code in a changed file is in the two numbers.
- **The direction** compares the health before with the health after: `UP`, `DOWN` or `SAME`.
  New code has no health before, so its direction is `NEW`. This applies to a new file, and
  to a change that has only new files.
- **The health of a file** is the mean of its functions. The length of the file is not in it:
  CQ-LOC reports the length. A function at two times its limit and a function at ten times
  its limit have the same score, 0. A split of a very large function into functions that are
  still above a limit thus moves the health only a little.
- A team can change a threshold. The values are in `.skillsaw/config.json`:

  ```json
  { "quality": { "base": "origin/develop", "thresholds": { "cc": 12, "go": { "floc": 80 } } } }
  ```

  A number applies to all languages. An object with the ID of a language applies to that
  language only. The keys are `cc`, `floc`, `param`, `nest`, `loc`, `coupDelta` and
  `coupImporters`.

## 4. Tools

skillsaw does not measure. It runs open tools and joins their output: `lizard` for the function
metrics of all languages, the linter of each language, and a dependency tool for the coupling.

```sh
npx @skillsaw/cli quality doctor                     # the tools of this repo: present or missing, with the install command
npx @skillsaw/cli quality measure                    # a table for the changed files, against the base
npx @skillsaw/cli quality measure --base origin/main --json   # the same, as JSON
npx @skillsaw/cli quality report --findings review.json       # a new HTML report, one history point and the index
npx @skillsaw/cli quality report --no-save                    # the same summary: no page, no index, no history point
npx @skillsaw/cli quality report --accepted accepted.json     # with the findings that the team accepted (section 8)
npx @skillsaw/cli quality check docs/quality/<id>/index.html  # validate a report page: `<path>: ok`, or one line for each problem
npx @skillsaw/cli hints <file>…                      # hints on the lines that you just changed
```

- The base is `--base`, else `quality.base` of the config, else the base of the pull request
  if `gh` gives one, else `origin/main`, `origin/master`, `main`, then `master`.
- In the JSON of `quality measure --json`, the health of the change is `score`: `before` (at
  the base), `after` (now), `delta` and `direction` (`UP`, `DOWN`, `SAME` or `NEW`). A value is
  `null` when it is not measured.
- The measurement includes the changes that are not committed.
- Run a measurement only when no gate and no other tool writes files in the repo. The CLI
  reads the list of changed files one time, at the start. `warnings` in the JSON is a list of
  the signs that the numbers are possibly not correct: a file went away or came while the
  tools ran, or the output of a tool was not readable. The table and the report show each
  warning. If the list is not empty, find the cause and measure again.
- When a tool is absent, its metrics show as "not measured", with an install command. This is
  not a failure. Do not install a tool unless the user agrees. `quality doctor` gives the
  install command that fits the machine: for a Python tool, `pipx`, then `uv tool`, then a
  virtual environment in `.venv`. It never gives a global `pip install`.
- When a tool is present and its output is not readable, the CLI runs the tool one more time.
  If that fails too, the metrics show as "not measured" with the cause "the output of <tool>
  was not readable", and with no install command.
- Some file types get no numbers from lizard: `.gts`, `.mts`, `.cts` and `.vue`. The
  measurement has no function metrics and no health score for them. In the Review role, read
  each of those files in the diff by hand.
- If the base is the same commit as `HEAD`, the measurement has no changed files. Run it again
  with `--base` and the first of `origin/main`, `origin/master`, `main` and `master` that is
  different from `HEAD`. Tell the user which base you used.
- Also run the real lint and test commands of the repo. This skill does not replace them.

## 5. Hints after each edit

After you edit a source file, run:

```sh
npx @skillsaw/cli hints <the files that you edited>
```

The command gives the findings on the changed lines only. It never blocks, and it always exits
with code 0. Read the hints. Fix a finding when the fix makes the code easier to read. When
the complexity is part of the problem, keep the code and say why in the hand-off.

In Claude Code, the plugin hook `hooks/hooks.json` runs `hints --hook` after each edit. The
hints then come as context, and you do not run the command.

## 6. Roles

### Plan

You do not change files in this role.

1. List the files that the plan changes.
2. Run `npx @skillsaw/cli hints <files>` and the linter of the repo on those files. Note each
   function that the plan changes and that breaks a threshold now.
3. Find the files that change most:

   ```sh
   git log --since="6 months ago" --format= --name-only -- <paths> | sort | uniq -c | sort -rn | head -20
   ```

   A file that changes often and breaks a threshold is a hotspot.
4. For a hotspot that the plan changes, recommend one refactor before the feature work. Name
   the smell and the refactoring (section 7).
5. Mark each status field, step field or set of dependent flags that the plan adds or changes.
   `state-machines.md` applies to it.
6. Mark each new domain value. `enum-comparisons.md` applies to it.

Give the plan a section "Quality impact" with:

- the files of the plan, with their current findings (metric ID, `file:line`, value);
- the hotspots, and the command that found them;
- the refactors to do first, each with its smell, its refactoring and the metric change that
  you expect;
- each state machine and each enum that the plan adds or changes, and the rule that applies.

Do not give time or effort estimates.

### Code

1. Write the test first for each change of behavior. Make sure that it fails, then make it pass.
2. Keep each new or changed function inside the thresholds of section 3.
3. After each edit, run the hints (section 5) and act on them.
4. Do not add a pattern, a class or an option that the task does not need.
5. Do not add a suppression comment to pass a check. Fix the cause, or report the finding.
6. Before the hand-off, run `npx @skillsaw/cli quality measure` and the lint and test commands
   of the repo.

At the hand-off, give the commands that you ran and a summary of their output. List each
finding that you kept, and say why. A claim with no output is not accepted.

### Review

You do not change source files in this role. The `polish-once` skill uses this role as its
code-quality pass, and then fixes the findings.

1. Run `npx @skillsaw/cli quality measure --json`. When the caller gives you this output, read
   it and do not measure again.
2. Get the diff against the same base: `git diff <base>...HEAD`, and `git diff` for changes
   that are not committed.
3. Read the diff for what the tools cannot see: SM-RULE, CQ-ENUM, CQ-N1, CQ-COV, CQ-LCOM4 and
   the smells of section 7.
4. For each changed `.gts`, `.mts`, `.cts` or `.vue` file, the review is by reading only. Read
   each changed function for the limits of section 3. Add one finding that names those files
   and says that no tool measured them. Use the level `Nit` when you have no other finding
   for them.
5. Give each finding a level:
   - `Important`: the change breaks a limit or a rule, or the review guide of the repo makes
     it important.
   - `Nit`: a small step down in quality.
   - `Good`: a step up. A `Good` finding has no fix.

   When a rule makes a finding `Important` and the real cost is small, keep the level,
   because the rule wins. Say the real cost in the evidence, so that the team can accept the
   finding (section 8). Do not accept a finding in this role: the team does that.
6. Report 10 `Nit` findings or fewer. Report a smell only when it makes the change harder to
   read, to change or to make correct. Each finding needs evidence.
7. Write the findings file. `reference/findings.md` gives the schema, and
   `reference/findings.example.json` is a full example. The report adds each broken limit of
   the measurement. Put one in the file only when you have a better reason or a better fix.
   Copy each finding that the team accepted before into the `accepted` list, or give its
   file with `--accepted`.
8. Before the first report of a repo, do the livery procedure and the folder check of
   `skillsaw-interviews.md` (sections 6 and 7). When a caller gives the role, ask nothing
   there: use the values that you found. Then build the report:

   ```sh
   npx @skillsaw/cli quality report --findings <the findings file>
   ```

9. Paste the summary that the command prints into your reply: the health and its direction,
   the counts and the path of the report. Use the same summary for a pull request comment.
10. Then add three sentences or fewer: the verdict, the files that went DOWN, and what was
    not measured. Name the files that you reviewed by reading only.

## 7. Smells

Name a smell with its refactoring.guru name, and give the refactoring.

| Smell | Sign | Refactoring |
|-------|------|-------------|
| Long Method | CQ-CC, CQ-BRANCH, CQ-FLOC, CQ-NEST | Extract Method; Replace Nested Conditional with Guard Clauses |
| Long Parameter List | CQ-PARAM | Introduce Parameter Object |
| Primitive Obsession | CQ-ENUM; a string or a map for a domain value | Replace with an enum or a value object |
| Switch Statements | a chain of branches over a status or a type | A state machine (`state-machines.md`), or a table from value to handler |
| Large Class | CQ-LOC, CQ-LCOM4; a class or a module that does many jobs | Extract Class |
| Message Chains | `a.b.c.d` across objects that the code does not own | Hide Delegate |
| Feature Envy | a function that uses the fields of another object more than its own | Move Method |
| Shotgun Surgery | CQ-COUP; one change needs edits in many modules | Move Method; Inline Class |
| Duplicate Code | the same block in two places of the diff | Extract Method |
| Speculative Generality | an option, a base class or a pattern with one use | Inline Class; remove it |

Do not recommend a pattern when the code has only one use for it. When a refactoring needs a
design pattern, read `patterns.md`. It gives each pattern with its idiom in the 8 languages.

## 8. The report

`quality report` writes one self-contained page, in the livery of the repo:
`docs/quality/<YYYY-MM-DD>-<branch-slug>/index.html`. It also appends the run to
`.skillsaw/quality-history.json` and writes the index `docs/quality/index.html` again.

The page has these parts:

- **Health:** the score from 0 to 100, its direction against the base, and its change from
  the last run of the branch. UP is green, DOWN is red, and no change is yellow.
- **Metrics by file:** metrics as rows, files as columns, and an Overall column.
- **Findings:** one card for each finding, with the metric ID, the file and line, a code
  excerpt, the reason and the fix. Filters by level and by file.
- **History of the branch:** the score of each earlier run, as a chart. The points are in the
  order of the commits, and the label of a point is the commit SHA and the commit date. The
  colour of a point is its change from the point before it. Each row of the table has the
  commit, the commit date, and the time of the report with a link to the page of its run. A
  history point has the two times: `commitTime` (the commit date of the measured head) and
  `time` (when the report was built).
- **Coupling of the changed modules:** an interactive graph of the imports in and out, with
  the change of instability.
- **Glossary**, **Interview record** and **Changelog**.

Do not edit the page by hand: run `quality report` again. Each run writes a new page and adds
one point to the history. It never writes on the page of an earlier run. The first report of
a day and a branch is in `<YYYY-MM-DD>-<branch-slug>`. The next reports of that day and
branch are in `<YYYY-MM-DD>-<branch-slug>-02`, `-03` and so on, and the history point has the
folder name as its `id`. On a detached HEAD, which is usual in a CI job, there is no branch
name: the folder is `<YYYY-MM-DD>-<sha7>`, with the first 7 characters of the commit SHA, and
the `Report:` line of the summary says so. To see the numbers with no new page, use
`quality report --no-save`.

**Accepted findings.** The team can keep a finding as it is, with a reason. Put it in the
`accepted` list of the findings file, or in a file for `--accepted`
(`reference/findings.md`). An accepted finding shows in the report as accepted, with its
reason and the name of the person. It is not in the count of the open findings. Its code
stays in the health, so the number does not lie.

Commit the report and the history file with the change when the team keeps reports in the
repo. If you are not sure, ask the user. The interview has a question for this.
