---
'@skillsaw/cli': minor
---

Add `skillsaw publish <page> [--json]`: it writes the files of one claude.ai artifact with several files to `.skillsaw/publish/<key>/`. The artifact has the page, its Markdown (`index.md`), the context of each work item of a PRD (`items/WI-n.md`), and the styles and the scripts in `assets/`, so an agent that reads it reads the Markdown, not the HTML. A link to a published page gets its claude.ai link, also in a row of an index page. The skills publish this way when the agent has a tool for several files. `markdown --item` now also gives the endpoints, the data and the diagrams of the items that the item waits for, the rollout, and a last section that names what it leaves out. On claude.ai, **Download .md** saves the file with the `downloads` capability.
