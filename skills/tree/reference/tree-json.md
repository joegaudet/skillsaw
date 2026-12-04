# tree.json

The CLI makes `tree.json` at the first `tree build` in a repo with pages. The agent edits
`title`, `owner`, `groups`, `place`, `up` and `bundle`. The CLI writes `published`.

```json
{
  "title": "Knowledge base",
  "owner": "Docs team",
  "groups": [{ "id": "export", "title": "Billing export", "summary": "The export of invoices." }],
  "place": {
    "walkthrough/2026-12-02-export-a-month": { "parent": "prd/2026-12-01-billing-export" },
    "one-pager/2026-12-01-billing-export": { "group": "export", "order": 1 }
  },
  "published": { "tree": { "url": "https://claude.ai/...", "hash": "...", "pages": { "...": "..." } } },
  "up": { "title": "All our repos", "url": "https://docs.example.com/knowledge-base/" },
  "bundle": { "assets": "cdn", "exclude": ["prd/2026-11-20-pricing"] }
}
```

| Field | Value |
|-------|-------|
| `title`, `owner` | The header of the knowledge base page. The default owner is `skillsaw`. |
| `groups` | The top level, in this order. `id` is a short slug. |
| `place` | For each page key (`<kind>/<folder>`, for example `one-pager/2026-12-01-billing-export`): `group` (for a root page), `parent` (a page key), `order` (lower first). |
| `published` | For each page key and `tree`: the claude.ai link and the hash of the published file. The record of the bundle (`tree`) also has the digest of each page (`pages`) and the names of its assets. It also has the digest of its root files, the CLI version and the mode. Write it only with `tree publish-record`. |
| `up` | Optional. A page above this knowledge base, for example the knowledge base of a family of repos. Each page, each kind index and the knowledge base page get it as their first crumb. `url` must be an `http` or `https` URL. |
| `bundle` | Optional. The settings of `publish tree`. `assets`: `cdn` (the default) loads the scripts and the styles from jsDelivr, and `files` puts them in the bundle. `exclude`: the page keys that stay out of the bundle. A link to an excluded page gets its public link, or becomes plain text. |

## How the CLI finds the parent

1. `place[key].parent`, when it is there.
2. Else the pages that the header of the page links to, of an earlier kind: one-pager, then
   PRD, then design review and ADR, then walkthrough, quality report and triage run. The
   oldest of them is the parent. The page shows *Also cites* links to the others.
3. Else the page is a root. It goes in `place[key].group`. With no group, it goes in the group
   of its tracker project (the `data-tracker="project"` cell of its header), with the name of
   that project. With neither, it goes under *Not placed*.

A child is always in the group of its root. A replaced ADR (status Superseded, with a link)
stays in its place, dimmed, with *Replaced by*.
