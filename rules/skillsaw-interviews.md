# Interviews: read first, then ask the gaps

Each skillsaw skill starts with an interview. The interview gets the facts that the skill needs
and that the repo does not give. This rule tells you how to do each interview.

## 1. Read before you ask

1. Read the request of the user.
2. Read the sources that the skill names in its `reference/interview.md`: the code, the diff,
   the linked documents and `.skillsaw/config.json`.
3. For each question in the question bank, look for the answer in those sources.
4. Do not ask a question that the sources answer. Tell the user the answer that you found, in
   one line, so that the user can correct it.

## 2. Ask only the gaps

- Each question in a question bank has a **Skip when** rule. Obey it.
- A later question can change with an earlier answer. Ask in rounds, not all at one time.
- Give each question 2 to 4 options. Put the option that you recommend first, and give the
  reason for each option in one sentence.
- Do not ask a question when all options give the same result.
- When the user gives an answer in their own words that is not one of the options, use it as
  given. Say in one line how you read it. Then change the later questions and their
  recommended options to agree with it.

## 3. Budget

| Size of the task | Questions |
|------------------|-----------|
| Small: one file, one clear change | 0 to 3 |
| Medium: one feature or one decision | 4 to 10 |
| Large: many parts, many readers or high risk | 11 to 20 |

Stop when the answers are sufficient to do the work. Do not use the full budget if it is not
necessary. If the user says "no questions" or gives all the arguments, do not ask: use the
recommended option for each gap and list those assumptions in the result.

## 4. How to ask

- **If the agent has a question tool** (for example `AskUserQuestion` in Claude Code): use it,
  with 4 questions or fewer in each call. Make more calls until you asked all the questions.
- **If the agent has no question tool:** write the questions as numbered text, with lettered
  options, in one message. Then stop and wait for the answer. Example:

  ```text
  1. Who reads this document?
     a) Engineers (recommended): the document can cite code.
     b) Customers: no code, task language only.
  2. …
  Answer with the number and the letter, for example "1a 2c".
  ```

Each question must be clear with no other text: the user sees the question, not your notes.

## 5. Record the interview

Put the questions and the answers into the artifact, in its interview record section, when the
skill makes an artifact. Also record each assumption that you made with no question. A reader
can then see why the artifact says what it says.

Record a question by its text, not by a number. The questions of a bank have no numbers,
because the skip rules change which questions you ask.

The record is the same in each artifact: one table in `section#interview`, with one row for
each question. Each row has three cells: the question, the answer and the source.

| Source | Use it for |
|--------|------------|
| User | An answer that the user gave. |
| Code | A fact that you found in the code. Give the path. |
| The name of a document (One-pager, PRD, README) | A fact that you found in that document. |
| Review | A result of a design review. Link the review page. |
| Assumption | A recommended option that you used with no question, and a question that you did not ask because it does not apply. Say why. |

A fact that you found is not an assumption: give its real source. `check` of each artifact
needs one row or more with the three cells.

**The author of a changelog row.** When an agent writes a page or changes it, the author of the
changelog row is the name of the owner with "(agent)" after it, for example
"Sam Rivera (agent)". The row that `new` writes has the name of the owner: add "(agent)" to it
when you are an agent. A person who changes the page writes only the name.

## 6. Livery: one time for each repo

The livery is the project name, the accent colour and the logo of each page. The skills
`feature-one-pager`, `prd`, `adr`, `walkthrough` and `design-review` do this procedure before they make a page.
The skill `code-quality` does it before it builds a report.

1. Run `npx @skillsaw/cli livery show`. With exit code 0, the repo has a livery: stop here and
   ask nothing.
2. With exit code 1, find the values in the repo:
   - The name: the title of `README.md`, then the name in the package manifest.
   - The accent colour: a brand colour in the CSS variables of the site, the design tokens or
     the theme file.
   - The logo: an SVG or PNG logo file in the repo.
   - Use the name as the project writes it in its own text. If the project writes its name in
     lower case (`switchyard`), keep the lower case. Do not change the spelling. To find the
     spelling:
     1. Read the `h1` of `README.md` (the first `# ` line). Remove a logo, a badge or a link
        from it, and keep the letters as they are.
     2. Read the `name` of the package manifest (`package.json`, `pyproject.toml`, `Cargo.toml`
        or a `.gemspec` file), without a scope such as `@owner/`.
     3. Read the first sentences of `README.md`. If the README writes the name in lower case in
        its sentences ("switchyard is a…"), use the lower case, also when the `h1` has a capital
        letter. A capital letter at the start of a sentence is not the spelling.
     4. If the sources do not agree in other letters than case, ask, with each spelling as an
        option.
   - If the repo has two brand colours or more, you did not find the accent colour: ask, with
     each colour as an option. Put the primary colour first, as the recommended option. The
     primary colour is the colour of the links and the main buttons of the site.
3. Tell the user each value that you found and its source, in one line.
4. Ask only for a value that you did not find, or for a value that has two candidates or more.
   Use this question:

   | Question | Options | Skip when | Changes |
   |----------|---------|-----------|---------|
   | Which name, accent colour and logo do the pages of this repo get? | **The values that you found** (recommended): name each value. For a value that you did not find, name the default: the folder name, the grey `#475569`, no logo. **Other values**: the user gives them. | `livery show` has exit code 0, or the repo gives the name and one accent colour. A logo is optional: do not ask for it alone. | The arguments of `livery set`. |

5. Save the values:

   ```sh
   npx @skillsaw/cli livery set --name "<name>" --accent '#rrggbb' [--logo <path>]
   ```

   The command writes the livery to `.skillsaw/config.json`. After that, `livery show` has
   exit code 0, and no skill asks again.
6. Record each value and its source in the interview record, or in the result.

## 7. Folders: before the first artifact in a repo

Do this check one time, before the first artifact of a repo. Skip it when the `docs` key of
`.skillsaw/config.json` has all six kinds, or when the repo has a skillsaw artifact folder.
When the `docs` key has only some kinds, a kind with no key goes into the common parent folder of
the other kinds (`skillsaw/adr` and `skillsaw/prd` give `skillsaw/design-reviews`). Run
`npx @skillsaw/cli docs show`: it tells where each folder comes from. If a folder is not correct,
set all six keys (step 5).

The default folders are `docs/adr`, `docs/prd`, `docs/one-pagers`, `docs/walkthroughs`,
`docs/quality` and `docs/design-reviews`. When `docs/` has a different use, the default is
`skillsaw/<kind>` at the repo root: `skillsaw/adr`, `skillsaw/prd`, `skillsaw/one-pagers`,
`skillsaw/walkthroughs`, `skillsaw/quality` and `skillsaw/design-reviews`.

1. Look at `docs/`. Find if it has a different use: a published site, or documents that a tool
   generates. Read the publish step (for example the pages workflow in `.github/workflows/`)
   to find which folder it publishes.
2. Read the instructions of the repo (`CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md`, `README.md`).
   Find if they name a place for decisions, specifications or plans.
3. Use this table. In a case that says "ask nothing", tell the user the folders in one line.

   | What you found | What to do |
   |----------------|------------|
   | `docs/` has no different use, and the instructions name no place. | Use the `docs/<kind>` folders. Ask nothing. |
   | Only a subfolder of `docs/` is published or generated (for example `docs/site`), and the publish step ignores the other folders. | The `docs/<kind>` folders are permitted. Use them, and say which folder is published. Ask nothing. |
   | All of `docs/` is published or generated. | Ask the question of step 4. The recommended option is `skillsaw/<kind>`. |
   | The instructions name a folder for decisions, specifications or plans. | Ask the question of step 4. The recommended option is that folder. |
   | The repo keeps its decisions in one file (for example one plan file in Markdown), not in a folder. | Keep the skillsaw folders of the other rows. Ask one question: "The decisions of this repo are in `<file>`. Do you want a line in that file that links each ADR?" The options are **Yes** (recommended): add one line for each ADR, with its number, its title and its path. **No**: the ADR pages are the only record. |

4. If the table tells you to ask, ask this question:

   | Question | Options | Skip when | Changes |
   |----------|---------|-----------|---------|
   | In which folders do you want the skillsaw pages? | **`skillsaw/<kind>` at the repo root, or the place that the repo names** (recommended): name the folder of each artifact type. **The defaults in `docs/`**: say what publishes or generates them. **Other folders**: the user gives them. | The `docs` key of the config has all six kinds, the repo has an artifact folder, or the table of step 3 says "ask nothing". | All six `docs` keys of `.skillsaw/config.json`: `docs.adr`, `docs.prd`, `docs.one-pager`, `docs.walkthrough`, `docs.quality` and `docs.design-review`. |

5. If the folders are not the `docs/<kind>` defaults, save all six folders with one command.
   Set the six keys also when you make only one artifact today: a later skill then does not
   write into `docs/`.

   ```sh
   npx @skillsaw/cli docs set --adr skillsaw/adr --prd skillsaw/prd --one-pager skillsaw/one-pagers \
     --walkthrough skillsaw/walkthroughs --quality skillsaw/quality --design-review skillsaw/design-reviews
   ```

   The command writes the `docs` keys of `.skillsaw/config.json` and keeps the other keys of
   the file. `npx @skillsaw/cli docs show` prints the folders.
6. Find if the repo has a format check (for example a Prettier script in the manifest or in
   CI). If it has one, add the artifact folders to the ignore file of the formatter (for
   example `.prettierignore`). The built pages are generated HTML, and a formatter must not
   change them. Tell the user which lines you added.

## 8. Tracker: before the first ticket or target in a repo

The tracker config tells the skills where tickets go, and which URL opens a page from a ticket.
The skills `configure`, `ticket` and `tickets` do this procedure. The skills `adr` and
`feature-one-pager` do it only when the user gives an epic or a project.

1. Run `npx @skillsaw/cli tracker show`. With exit code 0, the repo has a tracker config: stop
   here and ask nothing.
2. With exit code 1, find the values in the repo:
   - The tracker: the issue links in `README.md`, `CONTRIBUTING.md` and the pull request
     template, a tracker key in a commit message (`ABC-123`), or the tracker tools that the
     agent has.
   - The space: the team key, the repo (`owner/name`) or the project key in those links.
   - The pages URL: the publish step of the docs folder (for example a pages workflow in
     `.github/workflows/`). With no publish step, there is no pages URL.
3. Tell the user each value that you found and its source, in one line.
4. Ask only for a value that you did not find:

   | Question | Options | Skip when | Changes |
   |----------|---------|-----------|---------|
   | Which issue tracker does this repo use, and where do its tickets go? | **The tracker and the space that you found** (recommended). **Linear**, **GitHub Issues**, **Jira**, **Other**: the user gives the team, the repo or the project key. | `tracker show` has exit code 0, or the repo gives the tracker and the space. | `tracker set --kind --space`. |
   | At which https URL are the pages of this repo served? | **The URL of the publish step that you found** (recommended). **None**: a ticket links the file on the GitHub remote. **Other URL**: the user gives it. | The repo has no publish step and a GitHub remote, or the user said "no pages URL". | `tracker set --pages-url`. |

5. Save the values:

   ```sh
   npx @skillsaw/cli tracker set --kind <linear|github|jira|other> --space "<space>" [--pages-url https://…]
   ```

6. To link a page from a ticket, run `npx @skillsaw/cli tracker url <page folder>`. It gives the
   page under the pages URL, or the file on the GitHub remote when there is no pages URL. Do
   not write the URL by hand.
