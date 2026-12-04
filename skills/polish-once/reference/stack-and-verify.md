# Verify, stacks and the review account

## Verify: before the review is posted

A second reviewer checks each claim of the round before the post. The reviewer reads only the
diff of each fix and the record. It did not make the fixes, and it changes no file.

- **If the agent can start a read-only subagent** (for example the `reviewer` agent of Claude
  Code): give it the record and the fix commits.
- **If it cannot:** read each fix diff again yourself, as a new reader, before the post.

For each finding the reviewer gives one result:

| Claim | Results |
|-------|---------|
| `fixed` | CONFIRMED, PARTIAL or NOT FIXED |
| The reason of `accepted` or `not-fixed` | Sound or not sound |
| Each sentence of the remediation | True or false |

1. Send a PARTIAL or NOT FIXED finding back to its pass. Fix it, then verify it again.
2. Correct a false sentence in the record.
3. Change a reason that is not sound: fix the finding, or give a reason that a reviewer can
   check.
4. Write the result in `verify` of the record: `by` (the reviewer), `result` (`confirmed` when
   each claim was true, `corrected` when the round corrected errors) and `notes` (one line for
   each correction).

## A pass with no finding

Write `passes` in the record, one entry for each of the four passes. For a pass with no
finding, `checked` is necessary: one or two sentences that say what the pass read and checked,
for example "The token view checks access to the case." The review shows it, so the reader
sees the scope of the pass.

## Anchors

Give each finding with a `line` an `anchor`: `symbol` (the function, class or field) and
`snippet` (a short unique part of the line). After a rebase, `polish remap` finds the line
again with the anchor.

## A stack of pull requests

A stack is a chain of pull requests, each one on the branch of the one below it.

1. Run `npx @skillsaw/cli polish stack`. It lists the pull requests from the bottom up, with
   the base of each one.
2. Polish from the bottom up. Measure each pull request against the head of its parent.
3. When a lower pull request changes, rebase each upper branch onto its parent. Push it with
   `git push --force-with-lease`. Do not make merge commits. This is the only push that the
   safety rules permit with force.
4. After each rebase, run
   `npx @skillsaw/cli polish remap --record <file> --pr <number> --write`. It moves each finding
   to its line at the new head. A finding that it cannot find goes to the body, and the
   command lists it: check it.
5. Post the reviews when the stack is final, from the bottom up. The CLI posts only when the
   `head` of the record is the head of the pull request.

## The review account

A GitHub App posts the review, as `skillsaw-review` with a bot badge. So the review does not
look like the person who runs it.

1. Run `npx @skillsaw/cli polish app`. It tells which account posts.
2. If no app is configured, it prints the five setup steps. Give them to the user. The user makes
   the app one time, and installs it on each repo or organization.
3. The private key stays out of the repo: in `SKILLSAW_APP_KEY` (the PEM text or a path), or in
   `~/.config/skillsaw/skillsaw-review.pem`. `SKILLSAW_APP_ID` gives the app ID with no config.

With no app, the review posts as the user, with `🪚 skillsaw review` at the top of each
comment. Tell the user once.
