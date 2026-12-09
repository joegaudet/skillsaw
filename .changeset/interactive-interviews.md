---
'@skillsaw/cli': minor
---

The interview of each skill always occurs, and it is always interactive. The agent asks each
question with its question tool in the console (`AskUserQuestion` in Claude Code), and loads the
tool first when it is deferred. It does not print the questions as text and continue, and it
does not use a form widget for the free-text interview. Only an agent with no question tool
writes the questions in one message, then stops and waits.
