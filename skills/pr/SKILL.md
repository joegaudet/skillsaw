---
name: pr
description: Open a pull request, then run polish-once or polish-loop on it and post one comment for each round with the findings and the remediations, as the interview sets (polish, order, level, comments). With no `gh` or no GitHub remote, it writes the pull request text and the comments to files. Use when the user asks to create, open or ship a pull request; do not use it to review or edit a pull request that exists.
argument-hint: "[title=TEXT] [polish=none|once|loop] [order=pr-first|polish-first] [level=low|medium|high] [comments=yes|no] [rounds=N] [base=REF] [draft=yes|no]"
---

# Pull request

**Language.** Write all text that this skill makes in ASD-STE100 Simplified Technical English
(`simplified-technical-english.md`). This includes the title, the description and each comment.

**Rules.** This skill names each rule by its file name. Find the file in `.claude/rules/`, then
`.agents/rules/`, then `${CLAUDE_PLUGIN_ROOT}/rules/` (the skillsaw plugin of Claude Code).

The main path is: open the pull request, then run `polish-loop` with comments. Each round
makes one commit and one comment. The comment lists what the round found, what changed, and
the remediation for each finding. A reader of the pull request sees the full review record.

This skill uses the `polish-once` and `polish-loop` skills. It does not have its own passes.

## Safety rules

- Do not commit on the default branch. If the current branch is the default branch, ask for a
  branch name, make the branch, and continue there.
- Do not use `--no-verify`. Do not use `git add .` or `git add -A`: stage each path by name.
- Do not force-push. Do not merge the pull request.
- Fix the cause of a finding. Do not suppress it.
- A pull request is public to the team. Do not open it before the confirmation of step 3.
- Do not push to a remote that is not a GitHub host, unless the user asks.

## Arguments and config

| Argument | Values | Default |
|----------|--------|---------|
| `title` | The title of the pull request | You write it (see "Title") |
| `polish` | `none`, `once`, `loop` | `pr.polish`, else `loop` |
| `order` | `pr-first`, `polish-first` | `pr.order`, else `pr-first` |
| `level` | `low`, `medium`, `high` | `polish.level`, else `medium` |
| `comments` | `yes`, `no` | `polish.comments`, else `yes` |
| `rounds` | A number, 1 or more | `polish.rounds`, else 5 |
| `base` | A git ref | `pr.base`, else the default branch |
| `draft` | `yes`, `no` | `pr.draft`, else `yes` |

A team puts its own rules in `.skillsaw/config.json`, under `pr`. This skill has no rules for
branch names, issue trackers or media.

```json
{
  "pr": {
    "base": "main",
    "draft": true,
    "titlePattern": "[{ticket}] {summary}",
    "bodyTemplate": ".github/pull_request_template.md",
    "polish": "loop",
    "order": "pr-first"
  }
}
```

| Key | Meaning | When absent |
|-----|---------|-------------|
| `pr.base` | The base branch. | The default branch of the remote. |
| `pr.draft` | `true`: open the pull request as a draft. | `true` |
| `pr.titlePattern` | The pattern of the title. Placeholders: `{summary}`, `{type}`, `{scope}`, `{ticket}`. | The style of `git log --oneline -10`. |
| `pr.bodyTemplate` | The path of the description template. | `.github/pull_request_template.md` if it is there, else "Description" below. |
| `pr.polish` | The default answer for how much polish. | `loop` |
| `pr.order` | The default answer for the order. | `pr-first` |

The `polish` keys are in the `polish-once` skill. The CLI does not read the `pr` and `polish`
keys. The agent reads them from the file.

## Two cases: GitHub or not

This skill and the two polish skills use the same two cases. Find the case in step 1, and
tell the user which case applies.

| Case | Test | What this skill does |
|------|------|----------------------|
| (a) | `gh` is present (`gh --version`) and the remote is a GitHub host (`git remote get-url origin`). | It pushes the branch and opens the pull request. Each polish round with `comments=yes` posts a comment on it. |
| (b) | `gh` is absent, or the remote is not a GitHub host, or no pull request can open (for example, there is no remote). | It opens no pull request. It writes the title and the description to `.skillsaw/polish/<branch-slug>/pull-request.md` for the user to post. Each polish round with `comments=yes` writes its comment to `.skillsaw/polish/<branch-slug>/round-<n>.md` and prints it. |

- `<branch-slug>` and `<n>` are as in `polish-once`.
- In case (b), push only when the remote is a GitHub host. Do not push to a different remote
  unless the user asks. The interview has a question for this.
- `.skillsaw/polish/` is for the user to commit or to ignore. The skills do not stage it.
- Before you write the first file in `.skillsaw/polish/`, add the line `.skillsaw/polish/` to
  the ignore file of the formatter of the repo, when it has one (`.prettierignore`, for
  example). If not, `pull-request.md` and the round files can fail the format gate of the
  repo. `polish-once` has the same step ("Two cases: GitHub or not").
- The two orders work in case (b). With `pr-first`, this skill writes `pull-request.md` first,
  and each round then makes one commit and one `round-<n>.md`. With `polish-first`, one commit
  has the changes of all rounds. Recommend `pr-first`: the review record keeps one commit for
  each round.

## Steps

### 1. Read the state

```bash
git status --short
git branch --show-current
git symbolic-ref --short refs/remotes/origin/HEAD   # the default branch
git log <base>..HEAD --oneline
git diff <base>...HEAD
```

Read each commit, so that you know what changed and why. Find the case: (a) or (b). In case
(a), find if the branch has a pull request (`gh pr view`). If the branch has a pull request,
do not open a second one: tell the user, and go to step 6 for the polish.

If the base is the commit of `HEAD`, or the diff is empty, do not stop yet. Try `origin/main`,
`origin/master`, `main` and `master`, in this order. Use the first ref that exists and that
gives a diff, and tell the user which base you use. Stop only if none gives a diff.

### 2. Interview

Do the interview as `skillsaw-interviews.md` says. The question bank is `reference/interview.md`.
An argument on the command line, or a value in the config, answers its question: do not ask it.

### 3. Confirm

Tell the user what you will open, with real values: the case, the branch, the base, the
number of commits, the title, draft or ready, the polish and the order. In case (b), say that
no pull request opens, and give the path of the file. Wait for the answer. Skip this
step only if the user said "no questions" or gave the `title` argument.

### 4. Commit and push the work

1. If the tree has changes that are not committed, stage each path by name and commit. Use
   the commit message style of the repo.
   - The files that an earlier skillsaw skill wrote for this change are part of this commit:
     the artifact pages and their index, `.skillsaw/config.json`, the changed ignore file of
     the formatter, and the quality report with `.skillsaw/quality-history.json`. The request
     for a pull request is the request to commit them.
   - Leave a path out when the user chose to keep it local, or when `.gitignore` has it. Do
     not stage `.skillsaw/polish/` or a findings file.
   - Name these files in the confirmation of step 3, so that the user can refuse them.
2. In case (a), or in case (b) with a remote that is a GitHub host, run
   `git push -u origin <branch>`. With a different remote, push only if the user asked for it.
   With no push, tell the user that the commits are local.

With `order=polish-first`, do step 6 before this step.

### 5. Open the pull request

Write the title and the description (see below).

- Case (a): write them to temporary files, then run:

  ```bash
  gh pr create --base <base> --title "<title>" --body-file <file> [--draft]
  ```

  Give the user the URL of the pull request.

- Case (b): write `.skillsaw/polish/<branch-slug>/pull-request.md`, with the title as its
  first heading and the description below it. Also print the two in code blocks. Tell the
  user the path, and that the user posts the text. If the branch is on a remote, give the URL
  of the remote.

### 6. Polish

| `polish` | `order=pr-first` (the main path) | `order=polish-first` |
|----------|----------------------------------|----------------------|
| `none` | Do nothing. | Do nothing. |
| `once` | Run `polish-once` with `level`, `base` and `comments`. | Run `polish-once` with `level`, `base` and `comments=no`. |
| `loop` | Run `polish-loop` with `level`, `rounds`, `base` and `comments`. | Run `polish-loop` with `level`, `rounds`, `base` and `comments=no`. |

The two skills ask no questions when this skill calls them.

With `order=pr-first` and `comments=yes`, each round makes one commit, pushes it and posts one
comment. The format is in `polish-once/reference/round-comment.md`. In case (b), each round
writes its comment to its `round-<n>.md` file, and the push rule of case (b) applies.

Each round builds its quality report after its fixes and its gates, and commits that page
with the code (`polish-once`, step 7). Exactly one saved report and one history point exist
for each round. This skill builds no other report. When it needs the numbers at a different
time, for example for the "Polish" section of the description, it reads the summary of the
last round or runs `npx @skillsaw/cli quality report --no-save`.

With `order=polish-first`, the polish makes no commit (`comments=no`). Step 4 then commits the result. If
`comments=yes`, post one comment after step 5 that has the record of each round, in the same
format. Use the SHA of the commit of step 4. In case (b), write the record of each round to its
`round-<n>.md` file. Each round still saves its own report page, and the commit of step 4 has
each of them. Only the page of the last round shows the committed code.

With `order=pr-first` and `comments=no`, the polish changes stay in the working tree. Ask the
user before you commit and push them.

If the polish stops with findings that are not fixed, show them to the user.

### 7. Result

- Case (a): the URL of the pull request. Case (b): the path of `pull-request.md`, the paths of
  the round files, and if the branch is pushed.
- The outcome of the polish and the condition that stopped the loop.
- The number of rounds, commits and comments.
- The findings that are not fixed.
- The gate commands, with the pass and fail counts.
- Each assumption that you made with no question.

## Title

- If `pr.titlePattern` is there, fill it. Leave a placeholder out, with its brackets, when
  you have no value for it. Do not write a placeholder as it is.
- If not, use the style of the last ten commit titles of the repo.
- Use 70 characters or fewer. Say what changes for the user of the code.

## Description

If a template applies (`pr.bodyTemplate` or `.github/pull_request_template.md`), fill it. If
not, use this layout:

```markdown
## Summary

One to three sentences: the problem, the change, and the risk.

## Test plan

- [ ] One step that a reviewer can do, with the result to expect.

## Polish

Level medium, loop, 3 rounds, stable. Gates: `pnpm test` 212 passed, 0 failed.
```

- Write only the sections that have real content. Do not write placeholder text.
- Do not list each file. Do not paste the output of a tool.
- With `order=pr-first`, the pull request opens before the polish. Add the "Polish" section
  after step 6 (`gh pr edit --body-file <file>`). In case (b), write the section into
  `pull-request.md`.

## Comments

Each comment that this skill posts or writes to a file obeys the rules of
`polish-once/reference/round-comment.md`: your own words, `path:line` pointers, commit SHAs,
no pasted output, and a line that says that an AI agent wrote it.
