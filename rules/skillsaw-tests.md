# The tests of Q/A steps and walkthroughs

A Q/A check or a walkthrough step can name the automated test that proves it. The page then shows
the test code, the harnesses that the test drives, the result of the last run and, for a Q/A
check, a GIF of the run. The `qa-steps` and `walkthrough` skills use this rule.

## 1. Ask two questions

Add these two questions to the interview (`skillsaw-interviews.md`). Skip them when the repo has
no automated tests.

| Question | Options | Changes |
|----------|---------|---------|
| Do you want me to write the tests that are not in the repo? | **Yes, with TDD** (recommended): I write each missing test and each missing harness. **No**: the page shows each missing test as a suggestion. | The test files, or the suggested code in the page. |
| Do you want me to run the tests and put the results on the page? | **Yes** (recommended when the config has a test command). **No**: each test shows "Not run". | `build --run`. |

## 2. Find the test of each check

1. Find the test folders of the repo, for example `tests/acceptance/` or `e2e/`.
2. For each check or step, find the test that does the same action and expects the same result.
3. Write the ref as `<path>#<test name>`. The path starts at the repo root. The name is the
   title of the test, with no module or suite name.
4. Write `manual` for a check that a test cannot do, for example a check with a screen reader.

| Page | Where the ref goes |
|------|--------------------|
| Q/A steps | `data-test="<path>#<test name>"` on `article.check` |
| Walkthrough | `"test": "<path>#<test name>"` on the step in `steps.json` |

## 3. Write a missing test

Do this only when the user said yes to the first question.

1. Use the harness that the component ships. For example, a Formwright form has `FormHarness`,
   `SelectHarness` and `InputHarness` in `@ember-formwright/test-support`.
2. When no harness covers the screen, write a custom harness of the app in `tests/harnesses/`.
   Extend `ComponentHarness` of Harnessed, or a harness that a component ships.
3. Assert with the `should` matchers of Harnessed:
   `await form.branch.read('value').should.equal('central')`.
4. Write the test first. Run it, and make it pass with the code of the feature.

When the user said no, put the code of the test that you suggest in the page. The page shows it
as Suggested, with a dashed border.

| Page | Where the suggested code goes |
|------|-------------------------------|
| Q/A steps | `<script type="text/x-suggested-test">…</script>` in the card |
| Walkthrough | `"suggestedTest": "…"` on the step in `steps.json` |

## 4. Run the tests

1. Put the test command and its report in `.skillsaw/config.json`:
   `"tests": { "run": "pnpm playwright test", "report": "test-results/report.json" }`.
2. For a GIF of each Q/A check, use Playwright with `use: { video: 'on' }` and the JSON reporter.
   A JUnit XML report from another runner gives the results only, with no GIF.
3. Run `build --run`. The CLI runs the command, then writes `run.json` and `shots/<id>.gif` beside
   the page. Commit them with the page.

`build` with no `--run` uses the last `run.json`. It never runs the command.

## 5. Check

`check` gives an error for a ref that is not inside the repo, and for a test that is not in its
file and has no suggested code. It gives a warning for each check or step with no ref, when the
page has tests. A warning does not fail the check.
