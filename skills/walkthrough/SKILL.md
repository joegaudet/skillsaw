---
name: walkthrough
description: Makes a test script for QA, a help guide for end users, or both, for one flow of a web app, from real screenshots. Use it when the user asks for a walkthrough, a manual test script, QA steps, a how-to guide, a help page or user documentation with screenshots of a feature.
---

# Walkthrough

This skill makes one HTML page for one flow of a web app. One capture of the flow gives two
documents:

- A **test script** for QA. Each step has what to do, what the tester sees with the screenshot
  that shows it, the action after the screenshot, and a pass / fail / blocked control with a
  note. The page keeps the results in the browser. The
  tester can export them as a JSON file or a text file, or print the page.
- A **help guide** for end users. Each step has an instruction in task language, a tip or a
  warning if necessary, and the screenshot with the element to use marked on it.

The page shows one document, or the two as tabs. It is in the livery of the repo.

The same capture can also make a **narrated video** of the flow: a voice speaks each step while
the browser records it. The page then has a third tab, **Video**, with the player, the chapters,
the transcript and a download link. `reference/video.md` gives the details.

The screenshots come from a steps file, `steps.json`. The CLI runs the steps in a headless
browser with Playwright. After a change of the app, run the capture again to get the same
screenshots of the new app.

All commands are `npx @skillsaw/cli walkthrough <action>`. Run them from the repo.

**Language.** Write all text that this skill makes in ASD-STE100 Simplified Technical English
(`simplified-technical-english.md`).

**Rules.** This skill names each rule by its file name. Find the file in `.claude/rules/`, then
`.agents/rules/`, then `${CLAUDE_PLUGIN_ROOT}/rules/` (the skillsaw plugin of Claude Code).

## Secrets

Obey these rules in each step of this skill.

- Do not write a password, a token or a key into the config, the steps file, the page or a
  message. Do not ask the user to give you a secret.
- A `fill` action gets a secret from an environment variable: `"value": { "env": "NAME" }`.
  The user sets the variable in the shell. The page shows the name of the variable and a mask.
  The capture hides the field in each screenshot.
- A storage state file has session cookies. Tell the user to add its path to `.gitignore`.
- Use a test account and test data. Do not capture the data of real persons.
- A narration text goes to a speech engine. Do not put a secret in it. A cloud engine (`openai`,
  `elevenlabs`) gets the text only after a person gave consent with `walkthrough voice consent`.
  Do not give consent for the user. The API key stays in its environment variable.

## 1. Read

Read these sources before you ask a question:

1. The request of the user.
2. `npx @skillsaw/cli walkthrough profile show`. Exit code 1 tells you that the repo has no
   capture profile.
3. The livery and the folders of the repo: do the livery procedure and the folder check of
   `skillsaw-interviews.md` (sections 6 and 7).
4. The PRD of the feature, in `docs/prd/`: the flow and the acceptance criteria of its `FR-n`
   requirements. If there is no PRD, the feature one-pager in `docs/one-pagers/`: the flow and
   the UI examples.
5. The routes of the app, and the pages and components of the flow: the labels, the roles and
   the text of the controls.
6. The end-to-end tests of the flow, if there are some: the selectors, the sign-in and the
   seed data.
7. The scripts of the repo (`package.json`, `Makefile`, `README`): the start command, the
   port and the seed command.

## 2. Interview

Do the interview as `skillsaw-interviews.md` says. The question bank is `reference/interview.md`.

- Ask only the questions that the sources do not answer. For each answer that you found, tell
  the user the answer in one line.
- If the repo has no profile, ask the profile questions. If it has a profile, do not ask them.
- If there is no PRD and no one-pager for the flow, the test script covers the main path only,
  and the words are the labels of the UI. Record the two as assumptions.

## 3. Save the profile

Do this step only when the repo has no profile, or when an answer changes it.

```sh
npx @skillsaw/cli walkthrough profile set \
  --base-url http://localhost:3000 \
  --start-command "npm run dev" \
  --sign-in steps \
  --seed "Run npm run db:seed. It makes the account qa@example.com."
```

- `--sign-in none`: the flow needs no account.
- `--sign-in steps`: the steps file signs in through the form of the app. The password comes
  from an environment variable.
- `--sign-in storage-state --storage-state .skillsaw/state.json`: the capture loads a saved
  session. Tell the user to add the path to `.gitignore`. To make the file, write a
  walkthrough that signs in, then run its capture with `--save-state`.
- `--viewport 1280x800`, `--scale 2` and `--locale en-US` are the defaults. Change them only
  when the user asks.

**The start command has no shell.** It is one program and its arguments. `&&`, `;`, `|`, `cd`
and variables do not work, and `profile set` refuses a command that has `&&`. If the dev
script of the repo has more than one command (`npm run designs && vite`), do one of these:

- Use the script runner as the one program: `--start-command "npm run dev"`.
- Put the commands into a script file of the repo (for example `scripts/walkthrough-dev.sh`)
  and use that file as the start command.
- Tell the user to run the preparation commands one time, then use the server program alone.

Use a fixed port, and the option of the server that refuses a port that is in use (for
example `vite --port 4327 --strictPort`). The base URL is then always correct.

**The time limits.** Each limit is in milliseconds.

| Flag | Default | Limit of |
|------|---------|----------|
| `--start-timeout` | 60000 | The time that `capture --start` waits until the base URL answers. |
| `--navigation-timeout` | 60000 | One page load (`goto`). A dev server compiles the page on the first load, which can take a minute. |
| `--action-timeout` | 10000 | One other action: a click, a fill, a `waitFor`. Also the longest wait of `"settle": "animations"`. |

If the first `goto` fails with a timeout, the server was not ready: run the capture again, or
increase `--navigation-timeout`.

The profile is in `.skillsaw/config.json` under `walkthrough`. The team commits it.

## 4. Make the page

```sh
npx @skillsaw/cli walkthrough new <slug> --title "…" --owner "…" --audience qa|users|both
```

The command makes `docs/walkthroughs/<date>-<slug>/` with `index.html` and `steps.json`. The
default audience is `both`. The key `docs.walkthrough` of `.skillsaw/config.json` can change
the folder.

## 5. Write the steps file

Write `steps.json`. `reference/steps.md` gives the schema and an example.

- Write one step for each thing that the reader must see. A step is one screenshot. Two steps
  can show the same screen when the first one is a check of the initial condition and the
  second one is an action: they have different highlights.
- Put the actions that prepare the screen in `actions`. The capture runs them, then takes the
  screenshot. Put the action that leaves the screen (for example the click on **Save**) in
  `after`, and name the same element in `highlight`. The screenshot then shows the element
  before the click.
- The capture scrolls the element of `highlight` to the centre of the screenshot. To put a
  different element in view, use a `scroll` action with `"block": "start"`, `"center"` or
  `"end"`, and no `highlight`.
- Before each screenshot, the capture waits until no CSS animation and no transition runs
  (`"settle": "animations"`, the default of each step). Two captures then give the same
  picture. For an effect that a script makes with a timer, give the step a number of
  milliseconds, for example `"settle": 400`. `"settle": 0` gives a step no wait. The profile
  key `walkthrough.settle` (`profile set --settle animations|MS`) changes the default.
- Find an element by its role and name, or by its label. Use `text` or `placeholder` when
  there is no role or label. Use `testId` or `css` only when there is no other way.
- Write `expected` for a test script: what the tester sees after `actions`. The screenshot of
  the step shows exactly this. If the step has `after` actions, write `expectedAfter` for
  their result. Do not put the result of the `after` actions into `expected`. Take the results
  from the acceptance criteria if there are some.
- Write `help` for a help guide: what the user does, in the words of the user. Do not use the
  names of code. Add `tip` and `warning` only when they help the user.
- Set `"phone": true` when the user asked for phone screenshots.
- For a video: add `"video": { "detail": "standard", "language": "en-US" }` with the level and
  the language of the interview. Write `intro`, `outro` and a `narration` for each step at
  that level. `intro` is the whole spoken text of the title card. Keep it short: one or two
  sentences, about 4 to 6 seconds of audio. The card lasts as long as its audio, plus the pause.
  `outro` is the summary on the end card. A step with no `narration` speaks its `help` text.
  The voice starts a step when its actions and their waits are complete, so the screen already
  shows what the narration says. Write each text for the ear: `reference/video.md` gives the
  rules and examples.
- Pronunciation: you cannot hear the voice. To see how the voice says a word, run
  `npx @skillsaw/cli walkthrough voice phonemes "<text>"`. It prints the phonemes of Piper; the
  other engines do not support it. Show the phonemes to the user. Ask the user to listen to one
  sample (`voice samples`) all the same. Add a pronunciation (`walkthrough voice say <word>
  "<how>"`) only when the user heard the sample and says that the word is wrong.

## 6. Capture

1. Make sure that the app runs at the base URL. As an alternative, add `--start`: the CLI
   then starts the app with the start command of the profile and stops it at the end.
2. Make sure that each environment variable of the steps file has a value. If one has no
   value, ask the user to set it. Do not ask for the value.
3. Run the capture:

   ```sh
   npx @skillsaw/cli walkthrough capture docs/walkthroughs/<date>-<slug>
   ```

The CLI finds Playwright by itself, in this sequence: the folder that the environment variable
`SKILLSAW_PLAYWRIGHT_FROM` names, the repo, then the package of the CLI. Usually you set
nothing. Set `SKILLSAW_PLAYWRIGHT_FROM` only when Playwright is in a different folder, for
example a tools folder or a different workspace of a monorepo. If the CLI finds no Playwright,
the command gives the install commands. Ask the user before you install it.

If a step fails, the command stops with exit code 1. It gives the step id, the action, the
error and the path of a screenshot of the failure, `shots/failed-NN-<id>.png`. Look at that
screenshot, correct the action in `steps.json`, and run the capture again. `--step <id>` runs
to one step and writes only its screenshot. `--headed` shows the browser. A capture that
passes deletes the `failed-*.png` files, and the check reports one that remains.

After each page load and before each screenshot, the capture waits for the `load` event, for
the fonts and for each stylesheet of the page. If a stylesheet does not load, the step fails
with exit code 1 and the message names the URL of the stylesheet. A screenshot of a page with
no styles is thus not possible. Look at `shots/failed-NN-<id>.png`. Then:

- "the stylesheet <url> answered HTTP 404": the server does not serve that path. Do not run the
  capture again with no change. Look at the `href` of the `link` and at the static files of the
  dev server. For example, a Vite dev server serves only the files below its `base`, so a link
  such as `../site.css` outside the base gets 404. Tell the user: the fix is in the app or in
  the dev server, not in `steps.json`.
- "did not load (no answer in N ms)": the dev server is possibly not ready. Make sure that it
  runs, and run the capture again. If it is slow, give a page load more time with
  `profile set --navigation-timeout MS`.

With `--start`, the CLI stops the app and all its child processes at the end, and it returns
only when the port is free. You can run a second capture directly after the first one.

Look at each screenshot in `shots/`. Make sure that it shows the correct screen and that the
highlight is on the correct element. Make sure that it shows no secret and no data of a real
person.

## 6a. Make the video

Do this step only when the walkthrough has a `video` section.

1. Run `npx @skillsaw/cli walkthrough doctor`. It shows ffmpeg, Playwright and each speech
   engine, with what to do. Do not install a program: give the user the install command.
2. If the profile has no voice, run
   `npx @skillsaw/cli walkthrough voice samples docs/walkthroughs/<date>-<slug>`. It makes a
   short sample of 3 or 4 voices with a real sentence of the walkthrough. Give the user the
   paths. When the user picked a voice, save it:
   `npx @skillsaw/cli walkthrough voice set --engine piper --voice <voice>`.
   When the user names a voice with no samples, save it with `voice set` too.
3. Download a Piper voice only after the user agreed:
   `npx @skillsaw/cli walkthrough voice install en_US-ryan-medium`. With no voice in the profile,
   Piper uses `en_US-ryan-medium` when it is installed.
4. Add the video files to `.gitignore` (`reference/video.md`, "The files"). Tell the user which
   lines you added.
5. If the user chose other aids, no cards or a different pause, save them:
   `npx @skillsaw/cli walkthrough video set --aids pointer,highlight,bar --no-cards --pause 900`.
   `--aids` lists the aids that are on.
6. Run the capture with `--video`:

   ```sh
   npx @skillsaw/cli walkthrough capture docs/walkthroughs/<date>-<slug> --video
   ```

   The CLI checks ffmpeg and makes the audio of each text first. Before the recording starts,
   it loads the first URL of the steps one time in a page that it does not record, so a cold
   dev server does not show a blank page under step 1. Then it records the flow, takes the
   same screenshots as a capture with no video, and writes `video/walkthrough.mp4`,
   `video/poster.png`, `video/captions.vtt` and `video/timeline.json`. It prints which engine
   made the audio. A changed text makes only its own audio again.
7. Look at the video: open the page, play each chapter, and make sure that no frame shows a
   secret. Ask the user to listen one time to the product name and to each word that a voice
   can say badly.

## 7. Write the page

Edit `index.html`. Replace each element that has `data-todo` with the real text and remove
the attribute:

- The lead: the flow and its result, in one or two sentences.
- **Before you start**: the account or role, the data and the address that the reader needs.
- **Interview record**: one row for each question, with its answer and its source (User, Code,
  the name of a document, or Assumption), and one row for each assumption that you made with
  no question.
- **Changelog**: the author of a row that an agent writes is the name of the owner with
  "(agent)" after it (`skillsaw-interviews.md`, section 5).

Do not edit between `<!-- walkthrough:steps -->` and `<!-- /walkthrough:steps -->`. The
build writes that block. To change a step, change `steps.json`.

## 8. Build and check

```sh
npx @skillsaw/cli walkthrough build docs/walkthroughs/<date>-<slug>/index.html
npx @skillsaw/cli walkthrough check docs/walkthroughs/<date>-<slug>/index.html
```

- The build puts the steps into the page, and updates the index
  `docs/walkthroughs/index.html`. The page shows the screenshot files of `shots/`.
- Add `--inline` for one file that the user can send. The build then also writes
  `index.inline.html`: a copy with the screenshots in it. `index.html` stays the source. Do
  not edit that copy and do not commit it: add `index.inline.html` to `.gitignore`. The check
  does not read it.
- The check prints `<path>: ok`, or `<path>: N problems` and one indented line for each
  problem, with exit code 1. Correct each problem, then build and check again until the check
  prints `ok`.

## 9. Result

Tell the user:

- The path of the page, and that the folder (`index.html`, `steps.json`, `shots/`, and
  `video/timeline.json` for a video) is ready to commit. The MP4 is not for git.
- For a video: its path, its length, and which engine and voice made the audio.
- Each assumption that you made with no question.
- If the feature has a PRD with screens: that the `a.walkthrough` link of the PRD can point to
  this page. Offer to set the link, with a relative `href`, and to run `prd build` on the PRD.
- How to make the screenshots again after a change of the app: the capture command (with
  `--video` for a video), then the build command.

The statuses of a page are `draft`, `in-review`, `approved` and `superseded`. A new page is
`draft`. To change the status, change `data-status` and the text of the tag in the header, add
a changelog row, and build again.
