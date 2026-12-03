# @skillsaw/cli

## 0.1.0

### Minor Changes

- 5b11c4f: The first release of skillsaw.

  - `skillsaw install` copies the skills and rules into a repo, for Claude Code (`.claude/`) and
    for other agents (`.agents/` and `AGENTS.md`).
  - `skillsaw livery` sets the name, logo and colour that each artifact uses.
  - `skillsaw adr`, `prd`, `one-pager`, `quality` and `walkthrough` build and check the HTML
    artifacts of the skills, and `skillsaw index` writes the index page of each artifact type.
  - `skillsaw hints` gives advisory structure hints on the files that an agent changed.
  - `skillsaw review` makes a design review: a page where several people give a verdict and a
    note on the alternatives of a plan. The results go into the PRD.
  - `skillsaw walkthrough capture --video` records a narrated video of a walkthrough, with a
    local voice by default, captions and chapters.
  - `skillsaw docs` shows and sets the folder of each artifact type.
