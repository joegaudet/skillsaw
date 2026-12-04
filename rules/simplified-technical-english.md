## All written text: ASD-STE100 Simplified Technical English

Always write in ASD-STE100 Simplified Technical English (STE), in every repo. This applies to
all text that you write for people to read:

- Code comments and docstrings.
- Commit messages, PR titles, PR descriptions and PR review comments.
- Documentation: READMEs, `CLAUDE.md`, rules and skills.
- Issues, chat messages and other messages that a skill writes.
- Your replies in the chat.

STE text is clear to readers who do not have English as a first language, and to translation
tools. Every skill follows this rule, also when the skill does not say so. A repo's own STE
rule is more specific and wins on any conflict.

**Words**

- Use words from the STE dictionary, with their approved meaning: "show" for `display`,
  "start" for `initiate`, "make sure" for `ensure`. Use each word with one meaning only.
- Technical names (code identifiers, product and feature names, file paths) and technical
  verbs (`render`, `index`, `commit`, `push`) are permitted. Put identifiers in backticks.
- Do not use phrasal verbs (`set up` → "configure", `find out` → "find").
- Do not use the `-ing` form of a verb as a verb or noun ("Retrying the job…" → "If you
  retry the job…"), except in a technical name.

**Sentences**

- Use only the present, simple past and simple future tense.
- Use the active voice. Use the imperative for instructions ("Run the migration.").
- Write one topic in each sentence. A procedural sentence has 20 words or fewer; a
  descriptive sentence has 25 words or fewer.
- Use articles ("the", "a") where you can. Do not leave them out to make a note shorter.
- Write a warning or a precondition before the instruction it applies to.

**Paragraphs and lists**

- A paragraph has one topic and six sentences or fewer.
- Write one instruction in each list item, unless the user must do the actions at the same
  time.

**Brevity**

Write the fewest words that do the job. Keep the articles: STE text stays complete.

- Say each fact one time. Point to the file that has it; do not copy it.
- Do not explain what the reader can see in the code, the command or the table.
- Use a table for options, fields and conditions.
- Cut each sentence that does not change what the reader does.
- A skill: `SKILL.md` has 1500 words or fewer, each reference file 1500 or fewer, and the
  whole skill 5000 or fewer. `scripts/skill-budget.test.mjs` checks this.

**Patterns that are not STE**

Agents write these patterns often. Each one fails `prose check`. Write the STE form.

| Rule | Pattern | STE form |
| ---- | ------- | -------- |
| STE-CONTRAST | A claim next to a negated alternative: `X, not Y`, `not X but Y`, `It's not X, it's Y`, `not just X`, `isn't about X`, `rather than`, `(not Y)` | Say what the thing is, or what to do. Write a "Do not" instruction only to stop a real error. |
| STE-DASH | An em dash, or a spaced en dash, that joins two clauses | Two sentences, or a colon or a comma. |
| STE-WORD | A word that is not in the dictionary: `leverage`, `ensure`, `robust`, `seamless`, `comprehensive`, `crucial`, `utilize`, `in order to`, `prior to`, `additionally` | The STE word that the check gives. |
| STE-FILLER | Words that say nothing: `it's worth noting`, `importantly`, `at its core`, `let's`, `in summary` | Delete them. |
| STE-PHRASAL | A phrasal verb: `set up`, `find out`, `carry out`, `end up`, `roll out` | One verb: configure, find, do, become, release. |
| STE-QUESTION | A short question that the next sentence answers: `The result? X.` | The statement: "The result is X." |
| STE-LENGTH | A sentence of more than 25 words | Two sentences. |

| Not STE | STE |
| ------- | --- |
| `The cache is the problem, not the key.` | The cache is the problem. |
| `This isn't a dashboard — it's a control plane.` | This page starts and stops the jobs. |
| `Use a table, not prose, for options.` | Use a table for options. |

**Check the text**

- A page: the `check` command of its kind also checks the prose. The page fails while it has a
  problem.
- Other text (a ticket, a comment, a pull request, a commit message): run
  `npx @skillsaw/cli prose check <file>`, or `prose check -` with the text on the standard
  input. Fix each problem before you show the text or post it.
- In Claude Code, the skillsaw plugin also stops a write to a tracker or a document tool
  (Linear, GitHub, Jira, Notion) while its text has a problem. It also reads the title, the body
  and the body file of a `gh pr` or `gh issue` command, and the review fields of a `gh api` call.
- The check skips code, quoted lines and the interview record. In a page, `data-ste="off"` on an
  element skips it: use it only for quoted text, such as UI copy.

**Not in scope**

Quoted text (error messages, log lines, UI copy, user data), code, and commands stay as
they are. UI copy that users see follows the style of the product.

When you are not sure if a word is approved, use a simpler, more common word.
