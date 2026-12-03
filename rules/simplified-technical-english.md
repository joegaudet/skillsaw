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

- Use words from the STE dictionary, with their approved meaning ("show", not "display";
  "start", not "initiate"; "make sure", not "ensure"). Use each word with one meaning only.
- Technical names (code identifiers, product and feature names, file paths) and technical
  verbs (`render`, `index`, `commit`, `push`) are permitted. Put identifiers in backticks.
- Do not use phrasal verbs ("set up" → "configure", "find out" → "find").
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

Write the fewest words that do the job. Cut words, not articles: STE text stays complete.

- Say each fact one time. Point to the file that has it; do not copy it.
- Do not explain what the reader can see in the code, the command or the table.
- Use a table, not prose, for options, fields and conditions.
- Cut each sentence that does not change what the reader does.
- A skill: `SKILL.md` has 1500 words or fewer, each reference file 1500 or fewer, and the
  whole skill 5000 or fewer. `scripts/skill-budget.test.mjs` checks this.

**Not in scope**

Quoted text (error messages, log lines, UI copy, user data), code, and commands stay as
they are. UI copy that users see follows the product's own style, not this rule.

When you are not sure if a word is approved, use a simpler, more common word.
