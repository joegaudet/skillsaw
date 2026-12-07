# The replay of a check

The replay proves that a new check finds the group. Run the check on the code of each evidence
finding before its fix, and on the default branch. Do not check out an old commit in the
working tree. Keep the repo path of each old file, because a check can apply to some paths only.

## 1. Get the old commits

The branch of a merged pull request is often gone. The pull request ref stays:
`refs/pull/<n>/head`. Get it for each evidence pull request:

```bash
git fetch origin pull/<n>/head
```

## 2. Find the commit before the fix

Use the first rule that gives a commit.

| Finding | Commit |
| ------- | ------ |
| State `accepted` or `not-fixed` | `<head>`: the code still has it |
| State `fixed`, with `before` | The last commit of the range from `before` to `head` that has the line |
| State `fixed`, no `before` | `<head>^`, the parent of the head after the round |
| A commit that `git show` cannot read | None: the evidence is not replayable |

`before` is the head after the round before. The author can add the line after `before`, so
search the range from `before` to `head`, newest first:

```bash
git log --format=%H <before>..<head> -- <file>
```

Start at `<head>^`. Use the first commit where the line of the finding is in the file.

After a rebase, an old SHA can be gone from `refs/pull/<n>/head`. Then mark the evidence as
"not replayable" in the replay table. Do not count it as a miss.

## 3. Run the check

For each evidence finding, run the check on the old file at its real repo path. A tool that reads
standard input gets the file and its path, for example ESLint:

```bash
git show <commit>:<file> | npx eslint --stdin --stdin-filename <file>
```

For a tool that reads only files, add a temporary worktree at the commit. Run the check there on
`<file>`, with the new config. Then remove the worktree:

```bash
git worktree add --detach <temp folder> <commit>
git worktree remove --force <temp folder>
```

Then run the check on the default branch, on each file that the check covers.

## 4. Read the result

| Result | Action |
| ------ | ------ |
| The check flags each evidence location, and the default branch has no hit | Pass. |
| The check flags each evidence location, and the default branch has hits | Fix the hits in the same pull request, or list each hit in the body. |
| The check misses one or more replayable evidence locations | Change the check one time, then replay again. |
| The check still misses after that change | Do not use a check. Use the next kind of `kinds.md`. |

After a fall back, the body still gives the replay result in "Why a <kind>", so the reviewer
sees why no check fits.

## 5. The replay table

The body has one table, in the form of `body.md`:

| Run | Result |
| --- | ------ |
| Evidence: the head before each fix | 4 of 4 flagged, 0 not replayable |
| main at a1b2c3d | 0 new hits in src/ |
