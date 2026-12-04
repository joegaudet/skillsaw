---
'@skillsaw/cli': minor
---

Add `skillsaw publish tree`: it writes the knowledge base as one claude.ai artifact, the bundle. A viewer shows the tree, the breadcrumb and a search of all pages, and shows each page in place with no blank frame. A link such as `#adr-0003-scaled-scroll--decision` opens a page at a part, and Back works. The owner shares the bundle one time, and a new page needs no new share. `publish tree --json` marks the files that changed since the last publish, so an update sends only those files. The root `index.md` is the map of the pages for an agent. With `--assets cdn` (the default), the scripts and the styles come from jsDelivr with `integrity`; `--assets files` puts them in the bundle, and `--out` writes the bundle for GitHub Pages. `bundle.exclude` of `tree.json` keeps pages out.

Each page now has a Share button in its header. It copies the claude.ai link, the public link or a Markdown link. A `#` button on each section and card copies the link to that part. `tracker url --team` and `--part` print the same links.
