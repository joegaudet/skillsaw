---
'@skillsaw/cli': minor
---

Add `prose check` and `prose hook`: they find text that is not ASD-STE100. The check finds contrast framing (`X, not Y`, `It's not X, it's Y`, `not just X`) and dashes that join clauses. It also finds words that are not in the STE dictionary, filler and phrasal verbs. It finds a question that the next sentence answers, and sentences of more than 25 words. The `check` of a PRD, ADR, one-pager, walkthrough, design review, triage run and quality report now runs it. `polish review` refuses a round record that fails it. The plugin has a PreToolUse hook for a write to Linear, GitHub, Jira, Notion or a Composio tracker tool. A second hook reads a `gh pr` or `gh issue` command in Bash: its title, its body and its body file. Each hook stops the write while its text has a problem. `"prose": { "hook": false }` in `.skillsaw/config.json` turns the hook off. The STE rule now names each pattern. The skills, the rules and the guide pages of the site pass the check.
