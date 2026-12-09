---
'@skillsaw/cli': minor
---

The `idea` skill now asks a choice interview (`skillsaw-interviews.md`, section 12). You give the
idea in your own words one time, after the command or as the first question. Then the agent asks
rounds of real choices with its question tool. Each choice gets a follow-up, and the agent reads
the code between the rounds, so the options are the real models, jobs and screens. There are no
placeholder options such as "Ask me later". A new question goes into the question bank of the
skill before the agent asks it. The bank also asks how people solve the problem now.

The section headings of the idea, one-pager and PRD templates are now in Title Case, for example
"Who Has the Problem" and "Data Model and API Changes". A test checks each template and example.

Each interview now ends with "Is there anything else to add?": the choice interview of the
`idea` skill, and the free-text interview of the `prd` and `one-pager` skills.

The polish of the idea, PRD and one-pager uses one form, "Polish details", when the agent has a
form tool. Each section has A, B and the added facts, then **Accept**, **Edit** and **Keep my
text**. The form ends with "Anything else to add?".

The idea page shows each rough mock-up on the page, in an iframe viewer with a link to the full
page. `idea check` fails for a mock-up that is only a link.
