---
name: idea
description: Capture a feature idea as an idea one-pager in the words of the user, with a free-text interview (the problem, the proof, the idea, why now, the appetite, the blast radius), and rough mock-ups drawn from the screens that the user describes. It is the first page of a feature; the PRD and the ADRs come after it, then the release one-pager. Use when the user has an idea, asks to capture or pitch an idea, or runs /skillsaw:idea.
---

# Idea one-pager

An idea one-pager catches an idea before anyone plans it: one HTML page,
`docs/ideas/<date>-<slug>/index.html`, with rough mock-ups in `ui/`. The user writes it, in a
free-text interview. The agent proposes a polish and adds facts from the code, each with its
source.

The order of the pages of a feature is:

1. The idea one-pager (this skill).
2. One PRD or more (`/skillsaw:prd <idea>`), each with its ADRs (`adr` skill).
3. The release one-pager (`/skillsaw:one-pager <finished-prd>`).

**Language and rules.** The words of the user stay as the user wrote them. Write your own text
(the lead, the summaries, the interview record) in ASD-STE100
(`simplified-technical-english.md`). Find each named rule in `.claude/rules/`, `.agents/rules/`
or `${CLAUDE_PLUGIN_ROOT}/rules/`, in that order.

**Design system.** Before each mock-up, do the design system procedure of `skillsaw-interviews.md` (section 10).

**Publish.** After each `new` or `build`, do the publish procedure of `skillsaw-interviews.md` (section 9).

## Rules of this skill

1. Read the code. Do not change it. Write only the page, the pages in `ui/` and the index.
2. An idea can have open questions. Do not answer them for the user: the PRD answers each one,
   or makes it an ADR.
3. Do not make the idea larger than the user said. A feature that the user did not name goes
   into "not part of this idea" only if the user agrees.

## Procedure

### 1. Interview

Do the free-text interview of `skillsaw-interviews.md` (section 11) with
[reference/interview.md](reference/interview.md). Ask all eight questions, and nothing more.
Then read the code that the answers name, to find the blast radius and the facts for the polish.

### 2. Make the page

```sh
npx @skillsaw/cli idea new <slug> --title "<title>" --owner "<owner>"
```

Do the livery procedure and the folder check of `skillsaw-interviews.md` (sections 6 and 7)
first. The key `docs.idea` of `.skillsaw/config.json` can change the folder.

### 3. Polish and write the sections

Propose the polish of each section (section 11 of `skillsaw-interviews.md`), and put the result
that the user chooses into the `div.authored` of the section. Remove each `todo` class.

| Section | From the question |
|---|---|
| Header `p.lead` | One sentence that you write from the answer to question 3. |
| `#problem` | 1. Who has the problem, and what they do today. |
| `#evidence` | 2. The proof. |
| `#idea` | 3. The idea. |
| `#why-now` | 4. Why now. |
| `#appetite` | 5. The appetite: the most time that the idea is worth. The PRD stays inside it. |
| `#blast-radius` | 6. Who and what it touches, and the worst case for each. Add the facts that you found in the code: tables, jobs, other screens, other teams. |
| `#mockups` | 7. The screens. |
| `#open-questions` | 7. What we do not know yet, and the assumption that kills the idea if it is false. |
| `#estimate` | 8. The guess, in days, and the pages that the idea depends on (`skillsaw-interviews.md`, section 11). |

### 4. Draw the rough mock-ups

For each screen that the user describes in question 7, make one rough mock-up:

```sh
npx @skillsaw/cli idea ui docs/ideas/<date>-<slug> <name> --title "<what the screen shows>"
```

Draw only what the user said, in the design system of the repo. A rough mock-up shows the
layout and the main action, with one or two states. It is not a design. Then add one
`article.mockup[data-mockup="<name>"]` to `#mockups`, with a `p.viewer-say` that says what the
screen shows in the words of the user, and a link to `ui/<name>.html`. If the user sent a sketch,
put it in the article as an `img.shot`.

With no screen, delete the articles and put `data-ui="none"` on `section#mockups`.

### 5. Build and check

```sh
npx @skillsaw/cli idea build docs/ideas/<date>-<slug>
npx @skillsaw/cli idea check docs/ideas/<date>-<slug>
```

Correct each problem that `check` prints, until `check` exits with 0.

### 6. Review

1. Set `data-status="in-review"` and the tag text "In review". Add a changelog row. Build.
2. Give the user the path or the link, and stop.
3. When the user accepts the idea in words, set `accepted`. The PRD can then start:
   `/skillsaw:prd docs/ideas/<date>-<slug>`.

## Statuses

| Status       | Meaning                                                  |
| ------------ | -------------------------------------------------------- |
| `draft`      | The interview and the polish go on.                      |
| `in-review`  | The team reads the idea.                                 |
| `accepted`   | The team wants it. A PRD can start from it.              |
| `rejected`   | The team does not want it now. Write the reason.         |
| `superseded` | A newer idea replaces it. Link it in `#open-questions`.  |

## The PRD

```sh
npx @skillsaw/cli prd new <slug> --title "<title>" --owner "<owner>" --idea docs/ideas/<date>-<slug>
```

The command links the two pages: `dd[data-meta="idea"]` in the PRD, and a link in the PRD cell
of the idea. One idea can have more than one PRD. Do not edit those cells by hand.
