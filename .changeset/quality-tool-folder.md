---
'@skillsaw/cli': patch
---

The quality report and the structure hints use the linter and the dependency tool of the folder of an app (for example `frontend/node_modules`), and run them in that folder. Before, they looked only at the repo root, so a repo with its app in a subfolder got "the output of eslint was not readable". A repo with two languages also reports a coupling tool that is absent for one of them.
