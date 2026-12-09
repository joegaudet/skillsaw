---
'@skillsaw/cli': minor
---

The idea one-pager has new sections, in the order of its eight free-text questions: the
problem, the proof, the idea, why now, the appetite, the blast radius (with the worst case),
the rough mock-ups and the open questions, and the estimate. The sections "worst case", "how we know it worked"
and "not part of this idea" are gone, so `idea check` fails on an idea page of 0.9.0 until you
move its text into the new sections.

The `idea`, `prd` and `one-pager` skills now ask only their free-text questions. They ask no
choice questions and no follow-up round: the agent fills each gap from the code, or records an
assumption, and shows it in the polish.
