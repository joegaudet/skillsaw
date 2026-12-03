# The page of a design review

`npx @skillsaw/cli review build <dir>` writes `index.html` from `review.json` and
`responses.json`. The page has its styles and its scripts in it. It works from `file://`, in
any browser, with no server and no runtime.

## The header contract

The page has the header of each skillsaw page: an `h1` (the title), a `p.lead` (the purpose),
`dd[data-meta="status"][data-status]` with a `span.tag`, `dd[data-meta="owner"]`, and a
`section#changelog`. It also has `dd[data-meta="prd"]` and `dd[data-meta="one-pager"]` with the
links of `links`, and `section#interview` with `table.interview`. The index reads the header.
With `repoUrl`, the PRD and one-pager cells link into the repo host; without it, they show the
path as text. With `published`, the header has `dd[data-meta="published"]` with the claude.ai link.

## What a reviewer sees

| View | URL | Contents |
|------|-----|----------|
| Intro | `#intro` | The context, the purpose, who asked, the time, the deadline, how to answer, who sees the answers. The name and the role of the reviewer. |
| A step | `#<step id>` | The question, the variants with the flip buttons, the stage, the reason with the evidence, the answer buttons, the note, and Back and Next. |
| Your answers | `#summary` | The answers of this reviewer, the state of each step, and "Download my answers (JSON)". |
| Results | `#results` | After the close: the counts of each step, a "Reviewers disagree" flag, the notes by role, and the answers of each reviewer. |

The rail on the left lists the steps by section, with one dot for each step: empty (no answer),
amber (a note is missing), full (done). On a phone (760 px or less) the rail is a menu: the
"Steps" button opens it.

A round after the first shows only the steps that changed. The answers to the other steps stay
from the earlier round.

## Keys

| Key | Action |
|-----|--------|
| ← and → | The step before and the step after. |
| N and P | Now and Proposed. |
| A to D | Option A to D. |
| 1 to 9 | The answer with that number. |

Each key also has a button. The keys do nothing in a text field.

## Identity

- **On claude.ai, signed in:** the name comes from the sign-in. The page stores only the user
  id, never the name. It gets the names with `user.profiles(ids)` when it renders.
- **Else:** the reviewer types a name. The page keeps it in this browser. `responses.json`
  keeps a typed name as `name:<name>`, so it can never be the same as a claude.ai user id.

The reviewer also chooses a role: engineer, design, product or other. The summary groups the
notes by role.

## Where the answers go

- **Always:** in `localStorage` of this browser, with a key for the review, the round and the
  reviewer. Two reviewers on one computer do not mix.
- **On claude.ai with `db`:** in the document `responses/<user id>`, one write at a time.
- **At the end:** the reviewer can download a response file. The page uses the `downloads`
  capability when it has it, else a normal browser download. The file always has the name of
  the reviewer, not a claude.ai id: `review merge` takes a claude.ai id only from the export or
  the snapshot. The file name is `<review>-<reviewer slug>-r<round>.json`; the slug has only
  `a-z`, `0-9` and `-`.

## Who reads the answers

The intro screen and the invite tell the reviewers the real guarantee:

- **On claude.ai:** "Other reviewers do not see your answers until the review closes. The owner
  and the editors of this page can read them."
- **In folder mode:** "Response files are in the repo: anyone with access to the repo can read
  them."

While a round is open, the built page has no answers of that round: `review build` and
`review merge` put only the records of closed rounds into the page. `review merge` refuses an
open review unless it gets `--force-open`, because `responses.json` is in the repo.
`review progress` gives the owner who answered and how far, and writes nothing.

## The capabilities and the db rules

Publish the page with:

```json
{
  "db": { "rules": [
    { "path": "", "read": "view", "write": "admin" },
    { "path": "responses", "read": "admin", "write": "owner" },
    { "path": "responses/{self}", "read": "interact", "write": "interact" }
  ] },
  "user": { "scopes": ["profile"] },
  "downloads": {}
}
```

| Path | Read | Write | Why |
|------|------|-------|-----|
| `meta/state`, `results/all` (the root rule) | All viewers | The owner and the editors | The Close button of the owner writes the status and a copy of all answers. All reviewers then read the results. |
| `responses` | The owner and the editors | The owner | The owner view counts the progress of each reviewer, and the Close button copies the answers. |
| `responses/<user id>` | That reviewer | That reviewer (Contributor or higher) | Each reviewer reads and writes only their own answers. |

The private subtree `data/users/<id>/` is not used: there, the owner cannot read a row, so the
owner gets no progress and the close cannot copy the answers.

A rule is not encryption. The owner and the editors can read the raw rows before the close. The
page shows them only who answered and how far. So share the page with the reviewers at the
Contributor level, not Editor. A viewer at the Viewer or Commenter level cannot write: the page
then says that the answers are not saved on claude.ai, and the reviewer downloads the file.

The reviewer of a row is its document id, `responses/<user id>`, which the rules verify. The page
and `review merge` never take the reviewer from a field in the row. The page checks each row with
`ReviewCore.cleanRecord`: an answer that is not a choice of its step, a note that is not text or
is too long, and a row of an unknown role do not go into the results.

## After the close

The Close button writes `results/all` (a copy of all answers, with `closedAt`) and `meta/state`.
`review merge --snapshot` reads that copy. Only the owner and the editors can write it, and
`merge` drops each export record that is newer than `closedAt`.

`results/all` has the root rule, so it has read `view`: each person who can open the page, at
each level (Viewer, Commenter, Contributor, Editor), can read all answers, names and notes in it
after the close.

The rules of the publish stay until the next publish: a page cannot change them. So a reviewer
can still write `responses/<user id>` after the close. To stop it, publish the page again, to
the same link, with this rule in place of the `responses/{self}` rule:

```json
{ "path": "responses/{self}", "read": "interact", "write": "admin" }
```

The new rules apply from the next call after the new version goes live.

## Stages

A mock-up or a URL shows in a frame at its own width (`width`, default 1200 or 1280), scaled to
the width of the step. A one-pager mock-up tells the page its height, and gets the light or dark
theme of the page. A mock-up opens in the state of its `#key=value` link.

Each frame has a sandbox with no `allow-same-origin`: `allow-scripts` for a mock-up, and
`allow-scripts allow-forms` for a URL. On claude.ai, `stages/*` has the origin of the page. With
no sandbox, a mock-up could read the page and use `parent.claude` as the viewer. In the sandbox
the frame has an opaque origin, so it cannot. The height and the theme messages still work: the
page accepts a height only from the window of its frame (`e.source`), and the mock-up accepts a
theme only from its parent.

A live app that needs its own cookies (a sign-in) does not work in the frame. The page shows the
link "Open this app in a new tab" under each URL stage. The link "Open this design at full size"
opens a mock-up in a new tab with no sandbox, on the origin of the page. Put only mock-ups that
you trust in a review.

## Safety

- Text from other viewers (names, notes) goes into the page as text, never as markup.
- `check` fails on text in `review.json` that looks like a key, a token or a password.
- A link must be `https:`, `http://localhost`, `http://127.0.0.1` or relative: an evidence
  link, a URL stage and the "open" link. `check` fails on a different link, and `build` refuses
  it. The page shows a different link as text.
- A relative evidence link points into the repo, and it does not open on a published page.
  The build links it through `repoUrl`, or shows its repo path as text.
- A stage file must be in the repo. `build` and `check` refuse a path outside the repo, also
  through a symbolic link. `review new --from-prd` and `--from-one-pager` refuse a folder
  outside the repo.
