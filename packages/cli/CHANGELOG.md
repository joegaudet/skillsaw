# @skillsaw/cli

## 0.4.0

### Minor Changes

- 37f1bd5: Add the `design` command and the design system procedure: the mock-ups of `feature-one-pager`, `design-review` and `prd` use the tokens, components, rules and application chrome of the app. `design mockup` starts each screen from the chrome, `design refresh` updates old screens, and `design check` finds a screen that does not use them. A claude.ai design system can be the source too.
- 118e93e: Add `polish review`: it posts a polish round as one GitHub review. Each finding is an inline comment on its line, with a reply that gives the remediation and the state. The CLI resolves the thread of each fixed or accepted finding. With no `--post`, it writes the review as JSON. The `polish-once`, `polish-loop` and `pr` skills now write a JSON round record and use it.

  The `skillsaw-review` GitHub App posts the review (`polish app`, `polish app set`); with no app, it posts as you with a skillsaw line. Each comment shows the pass, the severity and the level with an emoji, each reply gives the state and then the change, and the body lists the findings that a higher level fixes. Add `polish remap` (move findings after a rebase), `polish stack` (the pull requests of a stack, bottom up), and the verify phase and checked passes in the round record.

- 9584e22: Add the `tree` skill and command: a knowledge base page that shows each skillsaw page as a tree, with search, filters and a What's new feed, and a breadcrumb on each page. Each `new` and `build` rebuilds it. Each page skill now publishes its pages to claude.ai with `tree stale` and `tree publish-record`.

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
