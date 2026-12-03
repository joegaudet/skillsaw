# review.json and responses.json

`review.json` is the source of a design review. The agent edits it, then runs
`npx @skillsaw/cli review build <dir>` and `review check <dir>`. The page (`index.html`) is
output: do not edit it.

## review.json

| Key | Necessary | Contents |
|-----|-----------|----------|
| `title` | Yes | The name of the review: two to six words, with no colon and no dash before an explainer. The `h1` and the page title, also on claude.ai. `review new` refuses a different title, and `check` warns. |
| `purpose` | Yes | One sentence: what the review decides. The `p.lead` of the page, and the first line in the index. |
| `context` | No | Four short sentences or fewer for a reviewer who does not know the project: what the project and the feature are. The intro of the page and the invite show it before the purpose. `check` warns at more sentences. |
| `owner` | Yes | The person who asked for the review and decides the splits. |
| `deadline` | No | `YYYY-MM-DD`. The page and the invite show it. Nothing closes the review at the deadline. |
| `status` | Yes | `draft`, `open`, `closed` or `applied`. Change it with `review status`, not by hand. |
| `repoUrl` | No | The https URL of the repo root, for example `https://github.com/<owner>/<repo>/blob/<branch>/`. The page links each relative evidence link and the PRD and one-pager links into it. Without it, the page shows each of these paths as text, because a relative link does not open on a published page. |
| `published` | No | `{ "url", "date" }`: the claude.ai link of the page. `review publish-record <dir> --url URL` writes it, with a changelog row. The header of the page shows it. |
| `links` | No | `{ "prd": "<PRD folder>", "onePager": "<one-pager folder>" }`, relative to the repo root. `review new` writes it. `check` makes sure that each page links the review back. |
| `verdicts` | No | Other words for a verdict set: `{ "<set>": [{ "id", "label", "note" }] }`. 2 to 6 choices each. `note: true` makes a note necessary. |
| `rounds` | Yes | `[{ "n", "opened", "hashes" }]`. `review status … open` and `review round` write it. Do not edit it. The hash of a step covers its JSON (the order of the keys does not matter) and the bytes of its mock-up and image files. |
| `steps` | Yes | One object for each step, in the order of the page. The time is 2 minutes for a `compare` step and 1 minute for each other step. 10 minutes or less is best; `check` warns above 15 minutes or above 15 steps. |
| `interview` | Yes | The interview record: `[{ "question", "answer", "source" }]`. |
| `changelog` | Yes | `[{ "date", "author", "change" }]`. The CLI adds a row for each status change. |
| `anonymousInRepo` | No | `true`: `review merge` writes "Reviewer 1…n" in place of ids and names, as `--anonymous` does. |

A text with `TODO:` is a placeholder: `check` fails until you replace it.

### A step

| Key | Contents |
|-----|----------|
| `id` | Lower case words with hyphens. The URL `#<id>` opens the step. |
| `section` | The heading of the step in the rail, for example "Decisions" or "Screens". |
| `type` | `compare`, `pick`, `rank`, `scale` or `text`. |
| `title`, `prompt` | The name of the step and the question to the reviewer. |
| `variants` | `compare`: 1 to 4. The other types: 0 to 4, to give context. Each is `{ "key", "label", "stage" }`. |
| `reason` | Why the step is in the review: the problem or the conflict, and the trade-off of each option. Necessary for `compare`. Do not give the pick of the PRD: `check` warns at "recommend" or "the PRD picks". |
| `evidence` | `[{ "ref", "href" }]`. `ref` is `path:line` (`check` opens the file), `FR-n`, `NFR-n` or `DEC-n` (`check` finds the id in the linked PRD), or other text such as `ADR-0003 D-2`. `href` is `https:`, `http://localhost`, `http://127.0.0.1` or relative: `check` and `build` refuse a different link. |
| `verdicts` | `compare` only: the name of a verdict set. Default: from the variant keys. |
| `choices` | `pick` and `rank`: 2 to 8 texts. |
| `scale` | `scale` only: `{ "low", "high" }`, the words for 1 and 5. |
| `source` | Where the step came from: `{ "prd": "DEC-2" }` or `{ "onePager": "<tab>" }`. |

The variant keys of a `compare` step decide its verdicts:

| Keys | Flip keys | Verdicts (default words) |
|------|-----------|--------------------------|
| `now`, `proposed` | N, P | Use proposed, Keep current, Needs change (note necessary) |
| `proposal` (one variant) | none | Accept, Needs change (note), Reject (note) |
| `A` to `D`, in order | A to D | One of the options, or None of these |

The other types: `pick` (one of the choices), `rank` (all choices in order), `scale` (1 to 5),
`text` (free text). The number keys choose an answer.

### A stage

| `kind` | Keys | Rule of `check` |
|--------|------|-----------------|
| `mockup` | `src`: a path from the review folder to an `.html` page, with `#key=value` for its state (one-pager mock-ups use `ui.js`), `width` (default 1200) | The file exists, is in the repo and is `.html`. `build` copies it into `stages/`. |
| `image` | `src`, `alt` | The file exists, is in the repo and is png, jpg, gif, webp or svg. `build` copies it. |
| `url` | `src`, `width` (default 1280) | `https://…`, or `http://localhost` or `http://127.0.0.1`. |
| `text`, `code`, `mermaid` | `text` | The text is not empty. The page shows Mermaid as its source. |

The page scales a mock-up or a URL to the width of the step.

### Example

```json
{
  "title": "Hold shelf choices",
  "purpose": "Choose the sort order and the layout of the hold shelf list.",
  "context": "The library keeps the books that readers asked for on a hold shelf. Staff look for a book there when a reader comes in.",
  "repoUrl": "https://github.com/example/library/blob/main/",
  "owner": "Sam Rivera",
  "deadline": "2026-12-09",
  "status": "draft",
  "links": { "prd": "docs/prd/2026-12-01-hold-shelf", "onePager": "docs/one-pagers/2026-12-01-hold-shelf" },
  "rounds": [],
  "steps": [
    {
      "id": "dec-1",
      "section": "Decisions",
      "type": "compare",
      "title": "How do we sort the shelf?",
      "prompt": "Which option do you choose?",
      "reason": "Staff find a hold by date or by name. By date is fast to build but slow to search by name. By name is fast to search but needs a sort.",
      "evidence": [{ "ref": "DEC-1", "href": "../../prd/2026-12-01-hold-shelf/index.html#DEC-1" }, { "ref": "src/shelf/list.ts:42" }],
      "variants": [
        { "key": "A", "label": "Shelf by date", "stage": { "kind": "text", "text": "Shelf by date\n\nCost: 1 day" } },
        { "key": "B", "label": "Shelf by name", "stage": { "kind": "text", "text": "Shelf by name\n\nCost: 2 days" } }
      ],
      "source": { "prd": "DEC-1" }
    },
    {
      "id": "screen-shelf",
      "section": "Screens",
      "type": "compare",
      "title": "The shelf list",
      "prompt": "Which layout is easier to scan?",
      "reason": "Staff scan the list many times each day.",
      "variants": [
        { "key": "now", "label": "Now", "stage": { "kind": "image", "src": "../../walkthroughs/2026-11-20-shelf/shots/02-list.png", "alt": "The list of today" } },
        { "key": "proposed", "label": "Grid", "stage": { "kind": "mockup", "src": "../../one-pagers/2026-12-01-hold-shelf/ui/grid.html#view=grid" } }
      ]
    },
    { "id": "clear", "section": "Other", "type": "scale", "title": "Clear labels", "prompt": "How clear are the labels?", "variants": [], "scale": { "low": "Not clear", "high": "Very clear" } }
  ],
  "interview": [{ "question": "Who reviews?", "answer": "The staff leads and one engineer.", "source": "User" }],
  "changelog": [{ "date": "2026-12-02", "author": "Sam Rivera (agent)", "change": "Drafted the review." }]
}
```

## A response file

The page downloads one file for each reviewer and round. The agent of a reviewer writes the same
form to `responses/<reviewer-slug>.json`. The slug has only `a-z`, `0-9` and `-`; `review merge`
skips a file in `responses/` with a different name. A response file is always a typed name.

```json
{
  "review": "2026-12-02-hold-shelf",
  "reviewer": "Ana Lee",
  "signedIn": false,
  "role": "design",
  "round": 1,
  "updated": "2026-12-03T10:15:00.000Z",
  "answers": {
    "dec-1": { "value": "B", "note": "", "time": "2026-12-03T10:10:00.000Z" },
    "screen-shelf": { "value": "change", "note": "Make the rows taller.", "time": "2026-12-03T10:12:00.000Z" },
    "clear": { "value": 4, "time": "2026-12-03T10:14:00.000Z" }
  }
}
```

- `reviewer`: the typed name. `review merge` stores it as `name:<name>`. It refuses a file with
  `signedIn: true` or with a claude.ai user id (`u_…`) as the reviewer: a claude.ai id comes only
  from the export or the snapshot.
- `updated` and `time`: ISO times. A time that is not an ISO time, or is in the future, counts as
  the oldest.
- `role`: `engineer`, `design`, `product` or `other`. `merge` drops a record of a different role.
- `note`: text of 4000 characters or fewer. `merge` drops an answer that is not a choice of its
  step, or that has a note that is not text or is too long, with a warning.
- A file is 2 MB or less.
- `review`: the folder name of the review. `review merge` skips a record of a different review.
- `value`: a choice id (`compare`, `pick`), a list in order (`rank`), 1 to 5 (`scale`), or text
  (`text`).

## The claude.ai export

On claude.ai, each signed-in reviewer has one document `responses/<user id>`:

```json
{ "reviewer": "<user id>", "role": "design", "rounds": { "1": { "answers": { }, "updated": "…" } } }
```

`review merge` and `review progress` read a JSON file of these documents: a list of
`{ "id", "data" }`, or the same list under `docs`, `documents` or `items`. The agent writes this
file with its data tool (for example ArtifactData, the `list` action of the `responses`
collection, each page). Give the file on the command line, not in `responses/`.

- The reviewer is the document `id` (`doc_id` also works), never the `reviewer` field of the
  body. `merge` warns when the body names a different reviewer, and refuses a document with no
  id.

## The results/all snapshot

At the close, the owner page writes the document `results/all`:

```json
{ "closedAt": "2026-12-09T17:00:00.000Z", "records": [ { "reviewer": "<user id>", "role": "design", "round": 1, "answers": { }, "updated": "…", "signedIn": true } ] }
```

`review merge <dir> --snapshot <file>` reads it. Only the owner and the editors can write it, so
its records keep their claude.ai ids. With a snapshot or `--closed-at <ISO time>`, `merge` drops
each export record that is newer than the close.

## responses.json

`review merge` writes it next to the page. The team commits it at the close. `merge` refuses an
open review unless it gets `--force-open`, and the page holds only the records of closed rounds.

**Personal data.** `responses.json` and the built page hold the reviewer ids, the typed names,
the roles and the notes. A public repo publishes them. `review merge --anonymous`, or
`"anonymousInRepo": true` in `review.json`, writes "Reviewer 1", "Reviewer 2" and so on in place
of the ids and the names. The map from each reviewer to the number stays only in
`.skillsaw/private/design-review/<review>.json`. The CLI writes a `.gitignore` of `*` in
`.skillsaw/private/`, so git does not add it.

```json
{ "review": "2026-12-02-hold-shelf", "records": [ { "reviewer": "…", "role": "…", "round": 1, "answers": { }, "updated": "…", "signedIn": false } ] }
```

It has one record for each reviewer and round: the newest record wins. The page shows the
results from this file, so the record stays when nobody can open the claude.ai page.
