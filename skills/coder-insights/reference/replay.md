# The replay of a check

The replay proves that a new check finds the group. Run the check on the code of each evidence
finding before its fix, and on the default branch. Do not check out an old commit in the
working tree: read each old file with `git show`.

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
| It has `before` (the head of the round before it) | `before` |
| No `before`, state `fixed` | `<head>^`, the parent of the head after the round |
| No `before`, state `accepted` or `not-fixed` | `<head>`: the code still has it |

If the check does not flag the location at that commit, the fix can be in an earlier commit.
Walk back through the commits that change the file: `git log --format=%H <commit> -- <file>`.
Use the first commit where the line of the finding is in the file.

## 3. Run the check

For each evidence finding, run the check on the old file:

```bash
git show <commit>:<file> > <temp folder>/<file name>
```

Then run the linter or the gate step on that file, with the new config. A tool that reads
standard input can read `git show` directly.

Then run the check on the default branch, on each file that the check covers.

## 4. Read the result

| Result | Action |
| ------ | ------ |
| The check flags each evidence location, and the default branch has no hit | Pass. |
| The check flags each evidence location, and the default branch has hits | Fix the hits in the same pull request, or list each hit in the body. |
| The check misses one or more evidence locations | Change the check one time, then replay again. |
| The check still misses after that change | Do not use a check. Use the next kind of `kinds.md`. |

After a fall back, the body still gives the replay result in "Why a <kind>", so the reviewer
sees why no check fits.

## 5. The replay table

The body has one table, in the form of `body.md`:

| Run | Result |
| --- | ------ |
| Evidence: the head before each fix | 4 of 4 flagged |
| main at a1b2c3d | 0 new hits in src/ |
