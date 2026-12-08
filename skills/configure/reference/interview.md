# Interview: configure

The method is in `skillsaw-interviews.md`. Read the sources first, then ask only the gaps.
This is a small task: 0 to 5 questions.

## Sources to read first

- `.skillsaw/config.json`, and the output of `livery show`, `docs show` and `tracker show`.
- `README.md`, the package manifest and the logo files of the repo.
- The CSS variables, the design tokens or the theme file of the repo.
- `docs/`, and the publish workflows in `.github/workflows/`.
- The issue links in `README.md`, `CONTRIBUTING.md` and the pull request template.

## Question bank

Ask in this order. The option that you recommend is first.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| Which name, accent colour and logo do the pages of this repo get? | The options of `skillsaw-interviews.md`, section 6, step 4. | Section 6 says skip, and the user did not ask to change the livery. | `livery set --name --accent --logo`. |
| Which fonts do the pages use? | **The fonts of the repo that you found** (recommended): name them and the stylesheet URL. **System fonts**: the default. | The repo has no web fonts, or the user did not ask about fonts. | `livery set --font-sans --font-serif --font-mono --fonts-url`. |
| In which folders do you want the skillsaw pages? | The options of `skillsaw-interviews.md`, section 7, step 4. | Section 7 says "ask nothing". | `docs set`. |
| Which issue tracker does this repo use, and where do its tickets go? | The options of `skillsaw-interviews.md`, section 8, step 4. Add **No tracker**: skip the tracker. | Section 8 says skip. | `tracker set --kind --space`. |
| At which https URL are the pages of this repo served? | The options of `skillsaw-interviews.md`, section 8, step 4. | Section 8 says skip, or the user chose no tracker. | `tracker set --pages-url`. |
| What is the URL of one issue, with `{id}` for the issue ID? | **The form of the tracker** (recommended): `https://linear.app/<workspace>/issue/{id}` for Linear, `https://<site>.atlassian.net/browse/{id}` for Jira, `https://<kiln host>/#/issues/{id}` for Kiln. **None**. | The user chose no tracker, or the tracker is GitHub: a GitHub issue ID has its repo. | `tracker set --issue-url`. |
| Which design system and app chrome do the mock-ups use? | **The values that you found** (recommended): the token files, the component catalog, the rule files and the chrome file. You wrote the chrome file from the layout component. **A claude.ai design system**: the user gives the link. **Other values**: the user gives them. | `design show` has exit code 0, or the repo has no user interface. | The arguments of `design set`. |

## Record

This skill makes no artifact. Give each answer and each assumption, with its source, in the
report to the user.
