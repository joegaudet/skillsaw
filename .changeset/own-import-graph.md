---
'@skillsaw/cli': minor
---

skillsaw measures the coupling (CQ-COUP) of TypeScript and JavaScript itself, so dependency-cruiser is not necessary. It reads the imports of each source file, with the `paths` aliases of the nearest `tsconfig.json`, and with `.gts` and `.gjs` files.
