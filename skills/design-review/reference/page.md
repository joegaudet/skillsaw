# The page of a design review

`npx @skillsaw/cli review build <dir>` writes `index.html` from `review.json` and
`responses.json`. The page has its styles and scripts in it, and works from `file://` in any
browser, with no server.

## The header contract

The header is the skillsaw header of each page, with `dd[data-meta="prd"]` and
`dd[data-meta="one-pager"]` (the `links`), `dd[data-meta="published"]` (when `published` is
set) and `section#interview` with `table.interview`.

## What a reviewer sees

The views are `#intro` (context, purpose, deadline, who sees the answers, and the name and role
of the reviewer), `#<step id>`, `#summary` (the answers, and "Download my answers (JSON)") and
`#results` (after the close: counts, a "Reviewers disagree" flag and the notes by role). A dot
for each step in the rail is empty (no answer), amber (a note is missing) or full. A round after
the first shows only the changed steps. The keys ← →, N P, A to D and 1 to 9 also have buttons.

## Identity

- **On claude.ai, signed in:** the page stores only the user id, never the name. It gets the
  names with `user.profiles(ids)` when it renders.
- **Else:** the reviewer types a name, which this browser keeps. `responses.json` stores it as
  `name:<name>`, so it never equals a claude.ai user id.

The reviewer also chooses a role: engineer, design, product or other.

## Where the answers go

- **Always:** `localStorage`, with a key for the review, the round and the reviewer.
- **On claude.ai with `db`:** the document `responses/<user id>`, one write at a time.
- **At the end:** a download of the response file `<review>-<reviewer slug>-r<round>.json`,
  with the `downloads` capability or a normal browser download. The file always has the typed
  name, never a claude.ai id.

## Who reads the answers

The intro and the invite tell the reviewers this guarantee:

- **On claude.ai:** "Other reviewers do not see your answers until the review closes. The owner
  and the editors of this page can read them."
- **In folder mode:** "Response files are in the repo: anyone with access to the repo can read
  them."

While a round is open, the built page has no answers of that round: `build` and `merge` put
only closed rounds into the page. `merge` refuses an open review unless it gets `--force-open`.

## The capabilities and the db rules

Publish the page with:

```json
{
  "db": {
    "rules": [
      { "path": "", "read": "view", "write": "admin" },
      { "path": "responses", "read": "admin", "write": "owner" },
      { "path": "responses/{self}", "read": "interact", "write": "interact" }
    ]
  },
  "user": { "scopes": ["profile"] },
  "downloads": {}
}
```

| Path                                        | Read                      | Write                                 | Why                                                                     |
| ------------------------------------------- | ------------------------- | ------------------------------------- | ----------------------------------------------------------------------- |
| `meta/state`, `results/all` (the root rule) | All viewers               | The owner and the editors             | The Close button writes the status and a copy of all answers.           |
| `responses`                                 | The owner and the editors | The owner                             | The owner view counts the progress; the Close button copies the answers. |
| `responses/<user id>`                       | That reviewer             | That reviewer (Contributor or higher) | Each reviewer reads and writes only their own answers.                  |

Do not use the private subtree `data/users/<id>/`: the owner cannot read it, so there is no
progress and the close cannot copy the answers.

A rule is not encryption. The owner and the editors can read the raw rows before the close; the
page shows them only who answered and how far. So share at the Contributor level, not Editor. A
Viewer or a Commenter cannot write: the page says so, and the reviewer downloads the file.

The reviewer of a row is its document id, which the rules verify. The page and `review merge`
never take the reviewer from a field in the row. The page checks each row with
`ReviewCore.cleanRecord`: an answer that is not a choice of its step, a note that is not text or
is too long, and a row of an unknown role stay out of the results.

## After the close

The Close button writes `results/all` (a copy of all answers, with `closedAt`) and `meta/state`.
`results/all` has the root rule, so each viewer at each level can read all answers, names and
notes in it after the close.

A page cannot change its rules, so a reviewer can still write `responses/<user id>` after the
close. To stop it, publish the page again, to the same link, with this rule in place of the
`responses/{self}` rule. It applies from the next call after the new version goes live.

```json
{ "path": "responses/{self}", "read": "interact", "write": "admin" }
```

## Stages

A mock-up or a URL shows in a frame at its `width`, scaled to the step. A one-pager mock-up
tells the page its height, gets the light or dark theme of the page, and opens in the state of
its `#key=value` link.

Each frame has a sandbox with no `allow-same-origin`: `allow-scripts` for a mock-up, and
`allow-scripts allow-forms` for a URL. On claude.ai, `stages/*` has the origin of the page, so
with no sandbox a mock-up could read the page and use `parent.claude` as the viewer. The page
accepts a height only from the window of its frame (`e.source`), and the mock-up accepts a theme
only from its parent.

A live app that needs its own cookies does not work in the frame. The page shows "Open this app
in a new tab" under each URL stage. "Open this design at full size" opens a mock-up in a new tab
with no sandbox, on the origin of the page. Put only mock-ups that you trust in a review.

## Safety

- Text from other viewers (names, notes) goes into the page as text, never as markup.
- `check` fails on text in `review.json` that looks like a key, a token or a password.
- Each link (evidence, URL stage, "open") must be `https:`, `http://localhost`,
  `http://127.0.0.1` or relative. `check` fails and `build` refuses on a different link; the
  page shows it as text.
- A relative evidence link goes through `repoUrl`, or shows as its repo path.
- A stage file must be in the repo. `build` and `check` refuse a path outside the repo, also
  through a symbolic link. `review new --from-prd` and `--from-one-pager` refuse a folder
  outside the repo.
