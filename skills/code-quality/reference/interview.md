# Interview: code-quality

The method is in `skillsaw-interviews.md`. Read the sources first, then ask only the gaps.

A review of one branch is a small task: 0 to 3 questions. The first use in a repo, or a plan
for a large change, is a medium task: 4 to 8 questions.

## Sources to read first

- The request of the user, and the name of the agent or the skill that called this skill.
- `git status`, `git branch --show-current` and the diff against the base.
- `.skillsaw/config.json`: the `quality` section (`base`, `thresholds`) and the `docs` folders.
- `npx @skillsaw/cli quality doctor`: the languages of the repo, and the tools that are present.
- `.skillsaw/quality-history.json`: the earlier runs of this branch.
- The review guide of the repo, if it has one (`REVIEW.md`, `CONTRIBUTING.md`).

## Question bank

Put the option that you recommend first.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| Which role do you want: plan, code or review? | **Review** (recommended when the branch has a diff): measure the change and build the report. **Plan**: find the hotspots before the work starts. **Code**: write the change inside the thresholds. | The request names the role ("review", "plan", "implement"), or a caller gives the role. | The role section of `SKILL.md` that you follow. Only Review builds the report. |
| Which base do you want for the comparison? | **The base that the CLI found** (recommended): name it in the option. **Another branch or commit**: the user gives the ref. **Save a base for this repo**: write `quality.base` to the config. | The user gave `--base` or a ref, `quality.base` is in the config, or `gh` gives the base of the pull request. | The `--base` argument of `quality measure` and `quality report`. |
| Which thresholds does the team want different from the defaults? | **Keep the defaults** (recommended): they follow the standards of each language. **Change some**: the user gives the metric and the number. **Use the limits of the linter config of the repo**: read them and save them. | `.skillsaw/config.json` has `quality.thresholds`, or the role is Review of one small change. | `quality.thresholds` in `.skillsaw/config.json`. Show the changed values in the reply. |
| `quality doctor` shows missing tools. Which do you want to install? | The recommended option depends on what `quality doctor` shows. Lizard is missing: **lizard only** (recommended), because it gives the health score and the function metrics. Lizard is present and the repo has no report (no `.skillsaw/quality-history.json`): **All missing tools** (recommended), so that the first report measures each metric. Lizard is present and the repo has a report: **None** (recommended), and the other metrics show as "not measured". Give the other two of the three as the other options. Do not recommend **None** for a first report. | `quality doctor` shows no missing tool for the languages of the diff. | The install commands that you run. Without lizard, the report has no health score. With no question (a caller, or "no questions"), do not install: say what is not measured and give the install command. |
| Does the change go through a state machine or a domain value? | **Let the review find it** (recommended): the reviewer reads the diff for SM-RULE and CQ-ENUM. **Yes**: the user names the field. **No**: skip these two checks. | The diff has no status field, no step field and no comparison with a string literal. | How much of the diff you read for SM-RULE and CQ-ENUM. |
| A changed function breaks a threshold. What do you want to do with it? | **Fix it in this change** (recommended when the function is new). **Accept it with a reason**: the complexity is part of the problem; the finding goes into the `accepted` list with the reason and your name. **Plan a refactor after this change**. | The measurement shows no broken limit, or the role is Review. | The work of the Code role, the `accepted` list of the findings file, and the "Quality impact" section of the plan. |
| Do you want the report in the repo? | **Yes, commit the report and the history file** (recommended): the trend then works for the team. **Keep them local**: add the quality folder and the history file to `.gitignore`. **Summary only**: print the summary and do not keep the page. | `docs/quality/` is in git or in `.gitignore`, or the role is not Review. | If you run `git add` for the report, or add the paths to `.gitignore`. Do not commit unless the user asks. |
| Who is the owner of the report? | **The git user** (recommended). **Another name or team**. | Always skip, unless the user asks for a name on the report. | The `owner` of the findings file. |

## Record

Record each question by its text, not by a number. In the Review role, write each question
and its answer into the `interview` list of the findings file. Give each row its `source`: `User`, `Code` with the path, the name of a document, or `Assumption` for an answer that you chose with no question. The report
shows the list in its "Interview record" section. In the Plan and Code roles, put the same list
at the end of the plan or the hand-off.
