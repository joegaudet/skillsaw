---
'@skillsaw/cli': minor
---

Each skill now has required interview questions that it asks each time. Config values,
arguments and "no questions" do not skip them: they only choose the recommended option. The
best guess is first, with its source, and the user can always write an answer.

- `pr` confirms the open pull request, the branch, the base, two titles, draft or ready, the
  polish, the level, the round limit, the reviews and the order. Step 3 is never skipped.
- `polish-loop`, `polish-once` and `pr` guess the review level and the round limit from the
  size of the diff (`skillsaw-interviews.md`, section 2).
- When a skill calls another, the first skill asks the required questions of both.
- `e2e-tests` asks for the requirements and their feature files in one question.
- `ticket` and `tickets` ask you to approve the titles, sizes and priorities before they file.
