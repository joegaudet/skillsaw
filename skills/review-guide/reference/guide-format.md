# The review guide: the format and the chain

This file is the one definition of a review guide. Other skills point to it.

A review guide is one Markdown file for one area of responsibility (AOR): a part of the code
that has its own reviewers. It has what a reviewer of that area knows. It can be long, and it
needs judgment.

| File | Who reads it | Where it is |
|------|--------------|-------------|
| A rule | The agent, for each task. It is in the main context. | `.claude/rules/`, `.agents/rules/` |
| A `REVIEW.md` | The code-review pass, for each change below its folder. | The root, or a folder of the code |
| A review guide | Only the reviewer of its area, and only when a change touches the area. | The four levels of "The chain" |

Do not put a review guide in `.claude/rules/`: it must stay out of the main context.

## The format

The file is `<name>.md`. It starts with frontmatter. The guide text follows.

```markdown
---
name: components
paths:
  - '**/*.gts'
  - 'app/components/**/*.ts'
---

# Components

## Arguments

A component reads its arguments and does not change them. The parent owns the data.

**Must:** A component does not write to a field of `@args`.
```

| Part | Rule |
|------|------|
| `name` | The name of the area, in kebab-case: small letters, digits and `-`. It is also the file name. |
| `paths` | A list of globs from the repo root. `*` matches in one folder. `**` matches each number of folders, also zero. |
| `paths: []` | The guide is off. It matches no file. |
| The text | One section for each topic, with a heading that a finding can cite. |
| `**Must:**` | A line that starts with `**Must:**` is mandatory. Each other line is advice. |

## The chain

The agent looks for guides in four folders, in this order. Level 1 is the nearest.

| Order | Folder | Level name |
|-------|--------|------------|
| 1 | `.claude/review-guides/` in the repo | `repo` |
| 2 | `.agents/review-guides/` in the repo | `repo` |
| 3 | `~/.claude/review-guides/` of the user | `user` |
| 4 | `${CLAUDE_PLUGIN_ROOT}/review-guides/` of the plugin | `plugin` |

- The agent collects the guides of all four folders by `name`.
- When two guides have the same `name`, the guide of the nearest folder wins. It replaces the
  whole file of the other guide. The agent does not merge the text of two guides.
- A guide with `paths: []` also wins over a guide of a later folder. So a repo can switch off a
  guide of the user or of the plugin.
- skillsaw ships no guide: the folder of level 4 is empty.
- A rule of the repo wins over a guide.

## Find the guides that match

1. List the `.md` files of the four folders. A folder that does not exist has no guide.
2. Read only the frontmatter of each file: `name` and `paths`.
3. For each `name`, keep the guide of the nearest folder. Record its level name.
4. Remove each guide with `paths: []`.
5. Match each glob against the files that you review. For the changed files of a branch:

   ```sh
   git diff --name-only --diff-filter=d "$(git merge-base <base> HEAD)" -- ':(glob)<glob>'
   git ls-files --others --exclude-standard -- ':(glob)<glob>'
   ```

   The first command gives the files with a change, committed or not, and no deleted file.
   The second gives the new files that git does not track. For all the files of the repo:
   `git ls-files -- ':(glob)<glob>'`.
6. A guide matches when one file or more matches one of its globs. Keep the list of the
   matched files of each guide.

Read the text of a guide only when it matches, and only as the reviewer of its area.
