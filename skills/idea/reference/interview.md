# Interview: idea

The method is in `skillsaw-interviews.md` (section 11). Ask all eight questions in plain text,
and nothing more. Each answer is necessary: if a question does not apply, the answer is "none"
and the reason.

| # | Question | Section |
|---|----------|---------|
| 1 | Who has the problem, and what do they do about it today? | `#problem` |
| 2 | What is the proof? A ticket, a quote, a number, or a thing that you saw. | `#evidence` |
| 3 | What is the idea, in two or three sentences? | `#idea`, and the lead |
| 4 | Why now? What changed, or what does it cost us to wait? | `#why-now` |
| 5 | How much time is it worth: a week, a month, a quarter? | `#appetite` |
| 6 | Who and what does it touch, and what goes wrong for each if we get it wrong? | `#blast-radius` |
| 7 | Which screens do you picture? What do we not know yet, and which assumption kills the idea if it is false? | `#mockups` and `#open-questions` |
| 8 | How long will it take to build, to Q/A and to do the rollout? A guess is fine. | `#estimate`, and the days of its Gantt chart (section 11) |

The problem comes before the idea, so that the team agrees on the problem first.

## Sources to read after the interview

- The code that the answers name: models, screens, jobs and tests.
- The other pages in `docs/ideas/`, `docs/prd/` and `docs/adr/`: an idea that is there already,
  and the decisions that the idea touches.
- The design tokens of the repo, for the rough mock-ups.

## Record

Each question is a row of `#interview`, with the source "User". Each fact that you added in the
polish is a row too, with its source ("Code: path", "PRD: FR-n", "ADR-n").
