# @skillsaw/cli

## 0.3.0

### Minor Changes

- 8fc1f33: Add `install --local` and the `local` command: skillsaw for you only, with no change that your team sees. Each path that skillsaw writes goes into `.git/info/exclude`, an `AGENTS.md` that git tracks stays as it is, and `docs set` and `livery set` keep the list current.
- 8fc1f33: Add the `tree` skill and command: a knowledge base page that shows each skillsaw page as a tree, with search, filters and a What's new feed, and a breadcrumb on each page. Each `new` and `build` rebuilds it. Each page skill now publishes its pages to claude.ai with `tree stale` and `tree publish-record`.

## 0.2.0

### Minor Changes

- ff2f397: Add the `configure`, `ticket` and `tickets` skills. Add the `tracker` command (`show`, `set`, `url`). `adr new` and `one-pager new` take `--epic <url>` or `--project <url>`, and `check` validates the optional tracker cell. `install` names the `configure` skill as the next step.
- d056351: Add the `triage` skill. It reviews the projects and epics of the tracker one at a time, worst first, and gives each one a verdict. Add the `triage` command (`new`, `add`, `next`, `build`, `check`, `status`, `publish-record`) and the `triage` artifact kind.

### Patch Changes

- c076526: The skills are shorter. Each skill says each fact one time, in terse ASD-STE100, and is in a
  word budget: 1500 words for `SKILL.md`, 1500 for each reference file and 5000 for the whole
  skill. The STE rule has a new "Brevity" section. The behaviour of the skills does not change.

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
