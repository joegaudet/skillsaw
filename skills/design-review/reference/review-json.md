# review.json and responses.json

## review.json

| Key | Necessary | Contents |
| --- | --- | --- |
| `title` | Yes | Two to six words, with no colon and no dash before an explainer. `review new` refuses a different title; `check` warns. |
| `purpose` | Yes | One sentence: what the review decides. |
| `context` | No | Four short sentences or fewer for a reviewer who does not know the project. `check` warns at more. |
| `owner` | Yes | The person who asked for the review and decides the splits. |
| `deadline` | No | `YYYY-MM-DD`. Nothing closes the review at the deadline. |
| `status` | Yes | `draft`, `open`, `closed` or `applied`. Change it only with `review status`. |
| `repoUrl` | No | The https URL of the repo root, for example `https://github.com/<owner>/<repo>/blob/<branch>/`. The page links the relative links into it. Without it, the page shows them as text: a relative link does not open on a published page. |
| `published` | No | `{ "url", "date" }`. `review publish-record <dir> --url URL` writes it. |
| `links` | No | `{ "prd", "onePager" }`: folders relative to the repo root. `review new` writes it. `check` makes sure that each page links the review back. |
| `verdicts` | No | Other words for a verdict set: `{ "<set>": [{ "id", "label", "note" }] }`, 2 to 6 choices. `note: true` makes a note necessary. |
| `rounds` | Yes | `[{ "n", "opened", "hashes" }]`. The CLI writes it. Do not edit it. A step hash covers its JSON (key order does not matter) and the bytes of its mock-up and image files. |
| `steps` | Yes | In page order. A `compare` step takes 2 minutes, each other step 1 minute. `check` warns above 15 minutes or 15 steps. |
| `interview` | Yes | `[{ "question", "answer", "source" }]`. |
| `changelog` | Yes | `[{ "date", "author", "change" }]`. |
| `anonymousInRepo` | No | `true`: `review merge` acts as with `--anonymous`. |

A text with `TODO:` is a placeholder: `check` fails until you replace it.

### A step

| Key | Contents |
| --- | --- |
| `id` | Lower case words with hyphens. The URL `#<id>` opens the step. |
| `section` | The heading in the rail, for example "Decisions". |
| `type` | `compare`, `pick`, `rank`, `scale` or `text`. |
| `title`, `prompt` | The name and the question. |
| `variants` | `compare`: 1 to 4. Other types: 0 to 4, for context. Each is `{ "key", "label", "stage" }`. |
| `reason` | The problem, and the trade-off of each option. Necessary for `compare`; a proposed change with no reason fails `check`. `check` warns at "recommend" or "the PRD picks". |
| `evidence` | `[{ "ref", "href" }]`. `ref` is `path:line` (`check` opens it), `FR-n`, `NFR-n` or `DEC-n` (`check` finds it in the linked PRD), or text such as `ADR-0003 D-2`. `href` is `https:`, `http://localhost`, `http://127.0.0.1` or relative. |
| `verdicts` | `compare` only: the name of a verdict set. Default: from the variant keys. |
| `choices` | `pick` and `rank`: 2 to 8 texts. |
| `scale` | `scale` only: `{ "low", "high" }`, the words for 1 and 5. |
| `source` | `{ "prd": "DEC-2" }` or `{ "onePager": "<tab>" }`. |

| `compare` variant keys | Flip keys | Verdicts (default words) |
| --- | --- | --- |
| `now`, `proposed`: a change to a thing that exists | N, P | Use proposed, Keep current, Needs change (note necessary) |
| `proposal`: one new thing | none | Accept, Needs change (note), Reject (note) |
| `A` to `D`, in order: options | A to D | One of the options, or None of these |

The other types: `pick` (one choice), `rank` (all choices in order), `scale` (1 to 5), `text`
(free text).

### A stage

| `kind` | Keys | Rule of `check` |
| --- | --- | --- |
| `mockup` | `src`: a path from the review folder to an `.html` page, with `#key=value` for its state; `width` (default 1200) | The file exists in the repo and is `.html`. `build` copies it into `stages/`. |
| `image` | `src`, `alt` | The file exists in the repo and is png, jpg, gif, webp or svg. `build` copies it. |
| `url` | `src`, `width` (default 1280) | `https://…`, `http://localhost` or `http://127.0.0.1`. |
| `text`, `code`, `mermaid` | `text` | Not empty. The page shows Mermaid as its source. |

### Example

```json
{
  "title": "Hold shelf choices",
  "purpose": "Choose the sort order of the hold shelf list.",
  "owner": "Sam Rivera",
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
      "reason": "By date is fast to build but slow to search by name. By name needs a sort.",
      "evidence": [{ "ref": "DEC-1", "href": "../../prd/2026-12-01-hold-shelf/index.html#DEC-1" }, { "ref": "src/shelf/list.ts:42" }],
      "variants": [
        { "key": "A", "label": "By date", "stage": { "kind": "text", "text": "Cost: 1 day" } },
        { "key": "B", "label": "By name", "stage": { "kind": "text", "text": "Cost: 2 days" } }
      ],
      "source": { "prd": "DEC-1" }
    }
  ],
  "interview": [{ "question": "Who reviews?", "answer": "The staff leads and one engineer.", "source": "User" }],
  "changelog": [{ "date": "2026-12-02", "author": "Sam Rivera", "change": "Drafted the review." }]
}
```

## A response file

The page downloads one file for each reviewer and round. An agent writes it to
`responses/<reviewer-slug>.json`. The slug has only `a-z`, `0-9` and `-`: the name in
lower case, with a hyphen for each group of other characters ("Ana Lee" is `ana-lee`).
`review merge` skips a file with a different name.

```json
{
  "review": "2026-12-02-hold-shelf",
  "reviewer": "Ana Lee",
  "signedIn": false,
  "role": "design",
  "round": 1,
  "updated": "2026-12-03T10:15:00.000Z",
  "answers": {
    "dec-1": { "value": "B", "note": "Search by name is more common.", "time": "2026-12-03T10:10:00.000Z" }
  }
}
```

| Field | Rule of `review merge` |
| --- | --- |
| `review` | The folder name of the review. A record of a different review is skipped. |
| `reviewer` | The typed name, stored as `name:<name>`. A file with `signedIn: true` or a claude.ai id (`u_…`) is refused: such an id comes only from the export or the snapshot. |
| `role` | `engineer`, `design`, `product` or `other`, else dropped. |
| `updated`, `time` | ISO times. A bad or future time counts as the oldest. |
| `value` | A choice id (`compare`, `pick`), a list in order (`rank`), 1 to 5 (`scale`) or text (`text`). An answer that is not a choice of its step is dropped, with a warning. |
| `note` | Text of 4000 characters or fewer, else the answer is dropped, with a warning. |

A file is 2 MB or less.

## The claude.ai export

Each signed-in reviewer has one document `responses/<user id>`:

```json
{ "reviewer": "<user id>", "role": "design", "rounds": { "1": { "answers": {}, "updated": "…" } } }
```

With ArtifactData, list the collection (`action: "list"`), and give `query.cursor` each
`next_cursor` until none comes back. Write a JSON list of `{ "id", "data" }` (also accepted under
`docs`, `documents` or `items`). Give it on the command line, and keep it out of `responses/`. The
reviewer is the document `id` (or `doc_id`), never the `reviewer` field. `merge` refuses a
document with no id.

## The results/all snapshot

At the close, the owner page writes the document `results/all`:

```json
{ "closedAt": "2026-12-09T17:00:00.000Z", "records": [{ "reviewer": "<user id>", "role": "design", "round": 1, "answers": {}, "updated": "…", "signedIn": true }] }
```

`review merge <dir> --snapshot <file>` reads it. Only the owner and the editors can write it, so its records keep their claude.ai ids. With a snapshot or `--closed-at <ISO time>`, `merge` drops
each export record that is newer than the close, with a warning.

## responses.json

`review merge` writes it next to the page. `merge` refuses an open review unless it gets
`--force-open`. It keeps one record for each reviewer and round: the newest wins. It warns
about a replaced record and a reviewer in two files. The page shows the results from this file. Its form is `{ "review", "records" }`, with records
as in the snapshot.

**Personal data.** `responses.json` and the built page hold the reviewer ids, typed names,
roles and notes, and a public repo publishes them. `review merge --anonymous`, or
`"anonymousInRepo": true`, writes "Reviewer 1", "Reviewer 2" and so on in place of the ids and
names. The map stays only in `.skillsaw/private/design-review/<review>.json`. The CLI writes a
`.gitignore` of `*` in `.skillsaw/private/`.
