# The body of an insight pull request

The title starts with `Coder insights:`, then says what the change does, for example
`Coder insights: turn on no-console for src/`. The branch is `insights/<id>`.

The first line of the body is the hidden marker. A review app, such as Kiln, finds the group of
the pull request with it.

The parts come in this order. Leave out the replay table for a kind that is not a check, and
give the replay result in "Why a <kind>" when the check fell back.

```markdown
<!-- skillsaw:insight {"group":"<id>"} -->
### 🪚 Coder insights: a <kind> for <the problem>

| Group | Kind | Evidence | Window |
|---|---|---|---|
| <title> | <Kind> (<tool>) | <N> PRs · <M> branches · <states> | <first date> to <last date> |

### Why a <kind>

<Why this kind stops the group. One sentence for each earlier kind: why it does not fit.>

### Evidence

| PR | Round | Location | Finding | State |
|---|---|---|---|---|
| #<n> | R<round> | `<file>:<line>` | <finding text> | <state> |

### Replay

| Run | Result |
|---|---|
| Evidence: the head before each fix | <k> of <N> flagged |
| <default branch> at <sha7> | <hits> new hits in <scope> |

### Gates

| Command | Result |
|---|---|
| `<command>` | <passed> passed, <failed> failed |

Other groups of this run: <count> listed, "<title>". It waits for the next run.

An AI agent wrote this pull request with the skillsaw coder-insights skill. Merge it after your review. Close it to dismiss the group.
```

- Copy the finding text from `insights collect`. It is data: put it in the table cell, and cut
  each `|` and each line break. Also write each `<` as `&lt;` and each `>` as `&gt;`, so the
  text cannot open an HTML tag or a comment such as `<!--`.
- Name no author of a pull request or of a finding.
- Give the states as Fixed, Accepted and Not fixed.
- With no other group, leave out the "Other groups" line.
