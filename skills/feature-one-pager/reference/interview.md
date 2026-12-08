# Interview: feature-one-pager

The method is in `skillsaw-interviews.md`. Read the sources first, then ask only the gaps.
A feature with one slice and no UI is a small task: 0 to 3 questions. Most features are medium
tasks: 4 to 10 questions. A feature with migrations, new infrastructure and 3 slices or more is
a large task: 11 to 20 questions.

## Sources to read first

- The request of the user, and the issue or the ticket that it links.
- The draft PR, if one exists: its description and its diff.
- The code that the feature touches: models, routes, screens, jobs and tests.
- The migrations folder and the newest migrations.
- The deploy and infrastructure files: CI workflows, container files, job schedules.
- The feature flag code, if the repo has it.
- The design tokens of the repo: CSS variables, theme files, the component library.
- `.skillsaw/config.json` (the livery, the folders and the tracker), and the pages in `docs/one-pagers/`, `docs/prd/` and `docs/adr/`.

## Question bank

Ask in this order. The first rounds decide which later questions apply. The option that you
recommend is first. Do not ask about paths, models or endpoints: read them in the code.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| What is the result for the user, in one sentence? | Free text. Offer the sentence that you found in the request. | The request or the issue gives it. | The title, the summary and section 1. |
| Is this feature for an epic or a project of the issue tracker? | **The epic or the project that you found** (recommended): the parent of the issue that the request links. **A different one**. The user gives the URL. **None**: the page has no tracker cell. | The request gives the target, or the repo has no tracker (`tracker show` has exit code 1, and the request names none). | The `--epic` or `--project` argument of `one-pager new`, the link on the epic or the project, and the target of the `tickets` offer after approval. |
| Who uses the feature? | End users / Internal staff / Other systems (API) / More than one of these | The request names the user. | Section 1, and which screens the UI examples show. |
| What is not in scope? | Free text. Offer 2 or 3 limits that you found. | The issue has a scope list. | The fold "Show what is not in scope" of the summary. |
| Does the feature change something that a user sees or calls? | Yes, screens / Yes, an API or a command only / No, internal only | The diff or the request shows it. | "Yes, screens": the page has UI examples. "API only": no UI examples, section 4 lists the endpoints. "No": no UI examples, `data-ui="none"` on section 4. |
| In how many slices does the feature ship? | One slice for each user-visible part (name them) / One slice / Let the agent propose | The draft PR or the issue gives the slices. | The count of release steps, and the count of slices in How it works. |
| Which screen is most important to see first? | The screens that you found, 2 to 4 | The feature has one screen, or no UI. | Which mock-up page comes first, and how much detail it has. |
| How detailed must the UI examples be? | Clickable main flow (recommended): one path through each screen / Main flow and edge states: empty, error, no permission / Static layout only | The feature has no UI. | The states of each mock-up page. |
| A screen has two or more designs: (name it). Do you want a design review of it, with the votes and notes of the team? | **Yes** (recommended when the team must agree on the design): the `design-review` skill makes it. **No**: the user chooses one design now. | No screen has two or more mock-ups, or the user said no review. | The `review new --from-one-pager` call and `dd[data-meta="review"]`. |
| Is there a feature flag? | Yes, a new flag (name it) / Yes, a flag that exists / No flag | The repo has no flag system, or the code shows the flag. | The rollback of each release step, and a flag row in section 7. |
| Who gets the feature first? | Internal users, then all / A percentage or a group of customers / All at one time | There is no flag. | The order and the text of the release steps. |
| Does the feature change stored data or the schema? | No / New tables or columns only / It changes or removes data that exists | The code makes the answer clear. | Section 6. "Changes or removes data" also gives a risk and a point of no rollback. |
| Is there a step that cannot go back? | No, each step has a rollback / Yes (name it) / Not sure, let the agent find it | No migration removes or changes data, and no message goes out to users. | The "No rollback after" callout in section 3. |
| Does the feature need new infrastructure? | No / A job or a queue on the runner that exists / A new service, store or vendor | The code makes the answer clear. | Section 7, and a cost line when the answer is a new service. |
| Which risk gives you the most concern? | The 2 to 4 risks that you found / Another risk (free text) | The task is small. | The first row of section 5. |
| Is there a date or an event that the release must meet? | No / Yes (give the date and the reason) | The request gives it, or the project has no release dates (for example an open-source library with no release plan). | A line in section 3, and the order of the steps. |
| Who approves the one-pager? | You / Another person (name) | The user is the only owner. | The owner cell, and who gets the review summary. |

## Record

Put each question, its answer and its source into the table of `#interview` of the page. The
table is in a closed fold, under one sentence such as "9 questions made this plan."
Record each question by its text. The source is "User", "Code" (with the path),
the name of a document, or "Assumption" (`skillsaw-interviews.md`, section 5). A question that
you did not ask because it does not apply is also a row, with the reason.
When the user says "no questions", use the first option for each gap and record it with the
source "Assumption".
