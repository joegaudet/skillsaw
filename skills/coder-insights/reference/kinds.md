# The four kinds

A suggestion has one kind. Try the kinds in this order, and use the first kind that stops the
group. A kind earlier in the list costs less: a program finds the problem, and no agent must
remember it. The body says why each earlier kind does not fit, in "Why a <kind>".

## 1. Check

A program finds each finding of the group with no agent: a lint rule, a type setting, a test or
a gate step.

- **Fits when** one rule of a tool that the repo has finds each evidence location. Examples: a
  `console.log` in `src/`, a function over the CQ-CC limit, an import across a layer.
- **The change:** the rule in the config of the linter, or one step in the gate script. Add a
  comment with the group ID and the count of findings.
- **Proof:** the replay of `replay.md`. A check that does not pass the replay is not a check.
- **Does not fit when** the finding needs judgment of the intent, or no tool of the repo can
  find it. Do not add a new tool or a new dependency for one group.

## 2. Review guide line

One line in `REVIEW.md`, which each polish round and each review reads.

- **Fits when** the findings of the group all have the state `accepted`. The team keeps the
  code, and the review reports it again in each round. The line tells the review not to
  report the finding, and gives the reason of the acceptance.
- **Also fits when** a review must look for the problem, and the author of the code does not
  need to change how it writes.
- **The change:** one line in `REVIEW.md` at the root, else in the folder of the files of the
  group.
- **Does not fit when** the agent that writes the code makes the mistake. The review then finds
  it each time. A rule stops it earlier.

## 3. Rule

A rule file that each agent reads before it writes code.

- **Fits when** no program can find the problem, and the agent that writes the code can avoid
  it with one instruction. Example: the focus does not go back to the button after a dialog
  closes. No lint rule knows which button opened the dialog.
- **The change:** a new `.claude/rules/<name>.md`, with the instruction, one reason and one
  short example. Add one line in `CLAUDE.md` that names it. If the repo uses `.agents/rules/`
  and `AGENTS.md`, use them.
- **Does not fit when** the fix is a procedure of many steps. A rule of many steps is a skill.

## 4. Skill

A skill file that gives a procedure of many steps.

- **Fits when** the findings come from the same procedure of many steps, and each pull request
  forgets a different step. Example: a new GitHub query and its schema test, its fixture and its
  type.
- **The change:** a new `.claude/skills/<name>/SKILL.md` with the steps in order, and a check
  at the end of each step.

## Cases

| Group | Kind | Why not an earlier kind |
| ----- | ---- | ----------------------- |
| A `console.log` in `src/` in 4 pull requests | Check | None. ESLint `no-console` finds each one. |
| The focus does not go back after a dialog closes | Rule | No program knows which control opened the dialog. A review finds it only after the code exists. |
| A state label function over CQ-CC, all `accepted` | Review guide line | The team keeps the functions, so no check and no rule applies. The review must stop the report. |
| A new GitHub query with no schema test | Skill | Each pull request forgets a different step of five. One rule line cannot hold the procedure. |
