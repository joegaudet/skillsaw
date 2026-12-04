---
'@skillsaw/cli': minor
---

`tree.json` can have an `up` link (`{ title, url }`): a page above the knowledge base, for example the knowledge base of a family of repos. `tree build` puts it as the first crumb of each page, of each kind index and of the knowledge base page. `tree check` reports an `up` URL that is not `http` or `https`.
