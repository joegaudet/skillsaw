---
name: review-guide
description: Write, change or switch off a review guide - one Markdown file with the review knowledge of one area of responsibility (AOR), the globs of its files and its mandatory lines. The polish skills then review each change of that area against it. Use when the user asks for a review guide, or wants to record how reviewers check one part of the code.
argument-hint: "[name=NAME] [level=repo|user] [paths=GLOB,GLOB]"
---

# Review guide

**Language and rules.** Write in ASD-STE100 (`simplified-technical-english.md`). Find each named rule in `.claude/rules/`, `.agents/rules/` or `${CLAUDE_PLUGIN_ROOT}/rules/`, in that order.

A review guide has what the reviewers of one area of responsibility know: the conventions, the
traps and the reasons. Only the reviewer of that area reads it, in the area review of
`polish-once` (`polish-once/reference/area-review.md`). So a long guide adds nothing to the main
context of the agent.

| File | Contents |
|------|----------|
| [reference/interview.md](reference/interview.md) | The question bank of the interview |
| [reference/guide-format.md](reference/guide-format.md) | The format of a guide, the chain of its four levels, and how to find the guides that match |

This skill writes one file. It has no CLI command and no config key.

| Argument | Values | Default |
|----------|--------|---------|
| `name` | The name of the area, in kebab-case | The name that you propose from the code |
| `level` | `repo`, `user` | `repo` |
| `paths` | Globs from the repo root, with a comma between them | The globs that you propose from the code |

## Procedure

### 1. Read

1. The guides that the chain finds, as "Find the guides that match" in
   `reference/guide-format.md` says: the `name`, the level and the `paths` of each one.
2. The agent instructions of the repo, the rules and each `REVIEW.md`. A rule wins over a
   guide, and a guide does not copy a rule.
3. `CODEOWNERS`, if it exists.
4. The code of the area: `git ls-files`, then the files that show its conventions.

### 2. Interview

Do the interview as `skillsaw-interviews.md` says, with `reference/interview.md`. An argument
gives the first option.

### 3. Write

| Level | File |
|-------|------|
| `repo` | `.claude/review-guides/<name>.md`. When the repo has an `.agents/` folder, write the same text to `.agents/review-guides/<name>.md` too. |
| `user` | `~/.claude/review-guides/<name>.md` |

- Write the frontmatter and the text as `reference/guide-format.md` says.
- Write one section for each topic. Give each section a heading that a finding can cite.
- Write what a general review cannot see in the diff: a convention, its reason, and the error
  that occurs without it. Name a file of the repo that shows it.
- Put each Must line of the interview in the section of its topic.
- For a topic that a rule or a `REVIEW.md` has, write one line with the name of that file.

### 4. Check

1. Run `git ls-files -- ':(glob)<glob>'` for each glob. Each glob must match one file or more.
   Correct a glob that matches nothing.
2. Make sure that no other guide of that level has the same `name`.
3. Tell the user which guide of a lower level this guide replaces. The agent then reads only
   the new file.
4. Run `npx @skillsaw/cli prose check <file>` on the guide. Correct each problem.
5. For the `repo` level, tell the user to commit the files. For the `user` level, tell the user
   that the guide applies only on this machine, and that a round record shows it as `(user)`.

## Change a guide

1. Find the guide and its level with the chain. Read the full file.
2. Ask only the questions that the change touches.
3. Change the file in its folder. Keep the copy in `.agents/review-guides/` the same.
4. Do step 4 again.

To change a guide of the user or of the plugin for one repo, write a guide with the same `name`
at the `repo` level. It replaces the whole file, so copy the text that you keep.

## Switch a guide off

- At its own level: delete the file, after the user says yes.
- A guide of the user or of the plugin, for one repo: write a guide with the same `name` and
  `paths: []` at the `repo` level. Give the reason in one line of text.

## Result

- The path of each file that you wrote, the level and the `name`.
- Each glob, with the count of files that it matches.
- The Must lines.
- The guide that this guide replaces, or "none".
- Each question, its answer and each assumption.
