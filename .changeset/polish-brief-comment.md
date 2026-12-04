---
'@skillsaw/cli': minor
---

`quality report --record FILE` adds a section for a polish round to the report. The section has the table of all findings, the checks of each pass, the notes, the guides, the gates and the verify result. With a published report, the `polish review` comment is short. It has the counts, the inline comments, the report link and the stop line of a loop. The findings that a higher level fixes are one line. The new `stop` field of the round record holds that stop line.
