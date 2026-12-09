---
'@skillsaw/cli': minor
---

The interview of each skill always occurs, and it is always interactive. The agent asks each
question with its question tool in the console (`AskUserQuestion` in Claude Code), and loads the
tool first when it is deferred. It does not print the questions as text and continue, and it
does not use a form widget for the free-text interview. Only an agent with no question tool
writes the questions in one message, then stops and waits.

The polish of the idea, PRD and one-pager shows each section by number and name, with A (your
words) and B (the polish) side by side and the added facts above the choice. The choices are
**Accept B**, **Edit** and **Keep A**. An answer can be an image: the page shows it in a
`figure` with alt text, and `check` fails for an image with no alt text or no file.
