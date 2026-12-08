---
name: walkthrough
description: Proposes a feature script from the work. Then makes one walkthrough for each approved feature, from real screenshots of a web app: a guided tour with a tab for each flow, text for reviewers and for end users, and an optional narrated video. Use it when the user asks for a walkthrough, a tour, a demo video, a how-to guide, a help page or user documentation with screenshots.
---

# Walkthrough

This skill makes one HTML page for each feature of a web app, in the livery of the repo. The
page explains the feature. It does not test it: a Q/A steps page does that.

- **Flows.** A feature has one or more flows. A flow is one task that a user does from start to
  end, for example "Place a hold" or "Check in". Each flow is a tab of the page.
- **The tour.** A flow shows one step at a time, with Back and Next and the arrow keys. A step
  has its title, its text and a large screenshot. Print and the Markdown view show all steps.
- **The switch.** With the audience `both`, a switch shows the text for **Reviewers**
  (`expected`: what the screen shows, with the `FR-n`) or for **End users** (`help`: the task
  in the words of the user).
- **The folds.** The page has the shared top of each skillsaw page: the TL;DR sentence, then
  the status, the owner and the date. Each section has a one-line summary, then its detail in a
  closed fold (`details.more`). The interview record is in a closed fold too.

The same capture can also make a **narrated video**, under the tour (`reference/video.md`).

**Modes.** Screenshot mode makes a screenshot set for each feature. Video mode also makes a
video for each feature. In the two modes, the user first approves a **feature script**
(section 3).

The CLI runs `steps.json` in a headless browser with Playwright. After a change of the app, run
the capture again. Run all commands from the repo as `npx @skillsaw/cli walkthrough <action>`.

**Language and rules.** Write in ASD-STE100 (`simplified-technical-english.md`). Find each named rule in `.claude/rules/`, `.agents/rules/` or `${CLAUDE_PLUGIN_ROOT}/rules/`, in that order.

**Publish.** After each `new` or `build`, do the publish procedure of `skillsaw-interviews.md` (section 9).

## Secrets

- Do not write a password, a token or a key into the config, the steps file, the page or a
  message. Do not ask the user for a secret.
- A `fill` gets a secret from an environment variable: `"value": { "env": "NAME" }`. The page
  shows the name and a mask, and the capture hides the field.
- A storage state file has session cookies. Tell the user to add its path to `.gitignore`.
- Use a test account and test data. Do not use the data of real persons.
- Do not put a secret in a narration. A cloud engine (`openai`, `elevenlabs`) gets the text
  only after a person gave consent with `walkthrough voice consent`. Do not give consent for
  the user. An API key stays in its environment variable.

## 1. Read and interview

Read the sources of `reference/interview.md`. Do the livery procedure and the folder check of
`skillsaw-interviews.md` (sections 6 and 7). Then do the interview as that rule says, with the
question bank of `reference/interview.md`.

## 2. Save the profile

Do this step only when the repo has no profile, or an answer changes it. The profile is under
`walkthrough` in `.skillsaw/config.json`, and the team commits it.

```sh
npx @skillsaw/cli walkthrough profile set \
  --base-url http://localhost:3000 \
  --start-command "npm run dev" \
  --sign-in steps \
  --seed "Run npm run db:seed. It makes the account qa@example.com."
```

- `--sign-in none`: no account. `--sign-in steps`: the steps use the sign-in form, with the
  password in an environment variable.
- `--sign-in storage-state --storage-state <file>`: the capture loads a saved session. To make
  the file, run the capture of a walkthrough that signs in, with `--save-state`.
- Change `--viewport 1280x800`, `--scale 2` and `--locale en-US` only when the user asks.
- The time limits, in ms: `--start-timeout` (60000) until the base URL answers with
  `capture --start`; `--navigation-timeout` (60000) for one page load; `--action-timeout`
  (10000) for one other action and for the longest `"animations"` settle.

**The start command has no shell.** It is one program and its arguments: `&&`, `;`, `|`, `cd`
and variables do not work, and `profile set` refuses `&&`. For a dev script with more than one
command, do one of these:

- Use the script runner as the program: `--start-command "npm run dev"`.
- Put the commands into a script file of the repo (for example `scripts/walkthrough-dev.sh`).
- Tell the user to run the preparation commands one time, then use the server program alone.

Use a fixed port that the server does not change (for example `vite --port 4327 --strictPort`).

## 3. Propose the feature script

Write the feature script as `reference/features.md` says. Show it to the user, and stop until the
user approves it. Then do sections 4 to 9 for each feature of the approved script, in sequence.

## 4. Make the page

Use the slug of the feature. One feature is one page, with a tab for each flow:

```sh
npx @skillsaw/cli walkthrough new <slug> --title "…" --owner "…" --audience qa|users|both
```

The command makes `docs/walkthroughs/<date>-<slug>/` (the key `docs.walkthrough` can change
it) with `index.html` and `steps.json`. The default audience is `both`. The steps file has one
flow with placeholder text and no steps. The page is already a tour, with the folds.

## 5. Write the steps file

Write `steps.json` from the approved script of the feature, as `reference/steps.md` says.
Replace the placeholder flow: write one item in `flows` for each flow of the script, and give
each step the `flow` of its tab. With
no PRD and no one-pager, cover the main path only, use the labels of the UI, and record the two
as assumptions. In video mode, add the `video` section and the approved texts
(`reference/video.md`).

## 6. Capture

1. Make sure that the app runs at the base URL, or add `--start`: the CLI then starts the app
   with the start command and stops it at the end.
2. Make sure that each environment variable of the steps file has a value. If one has none,
   ask the user to set it. Do not ask for the value.
3. Run `npx @skillsaw/cli walkthrough capture docs/walkthroughs/<date>-<slug>`.

The CLI looks for Playwright in `SKILLSAW_PLAYWRIGHT_FROM`, the repo, then its own package. Set
that variable only when Playwright is in a different folder. If the CLI finds none, it gives
the install commands: ask the user before you install.

A failed step stops the capture with exit code 1, the step, the error and
`shots/failed-NN-<id>.png`. Look at that screenshot, correct `steps.json`, and capture again.
`--step <id>` runs to one step and writes only its screenshot. `--headed` shows the browser.

- "the stylesheet <url> answered HTTP 404": the server does not serve that path, for example a
  Vite server serves only the files below its `base`. Do not capture again with no change. Tell
  the user that the fix is in the app or the server.
- "did not load (no answer in N ms)", or a timeout of the first `goto`: the server was not
  ready. Make sure that it runs and capture again, or increase `--navigation-timeout`.

Look at each screenshot in `shots/`: the correct screen, the highlight on the correct element,
no secret and no data of a real person. If the app does not agree with the approved script, stop
and tell the user. A change of a selector needs no approval.

## 7. Make the video

Do this step only in video mode. Do items 1 to 5 one time, for the first feature.

1. Run `walkthrough doctor`. Do not install a program: give the user the install command.
2. If the profile has no voice, run `walkthrough voice samples docs/walkthroughs/<date>-<slug>`
   and give the user the paths. Save the voice that the user picks or names:
   `walkthrough voice set --engine piper --voice <voice>`.
3. Run `walkthrough voice install en_US-ryan-medium` only after the user agreed.
4. Add the video lines to `.gitignore` (`reference/video.md`) and tell the user which.
5. Save other aids, cards or pause:
   `walkthrough video set --aids pointer,highlight,bar --no-cards --pause 900`.
6. Run `walkthrough capture docs/walkthroughs/<date>-<slug> --video`.
7. Check the video as `reference/video.md` says.

## 8. Write the page

In `index.html`, replace each `data-todo` element with the real text and remove the attribute.
Keep the form of the page: an `h2` as the first child of each `section`, then one summary
sentence, then the detail in `<details class="more">`. The summary of a fold names what is in
it, for example "Show the 10 questions". Do not type an emoji in an `h2`: the section id gives it.

- **The lead** (in `.tldr`): one sentence, the feature and its flows. After the capture, put
  one screenshot after the lead as `<img class="shot">`, with `alt`, `width` and `height`.
- **Before you start** (the callout): one sentence with the app and the setting. In the fold:
  the address, the account or role, and the data.
- **Interview record**: one sentence, "N questions made this walkthrough.", and the fold
  "Show the N questions". In the table, a row for each question and assumption
  (`skillsaw-interviews.md`, section 5). Also the row "Which features do the walkthroughs
  show?" with the approved features and the source User.
- **Changelog**: the summary sentence gives the date of the last change, and the fold gives the
  number of changes. The author of an agent row is the owner with "(agent)" after it.
- **Not in the video** (optional, in video mode): when the video does not show a part of the
  feature, add `<section id="not-in-video">` before the interview record. Write one sentence,
  then the reason in a fold "Show why".

Do not edit between `<!-- walkthrough:steps -->` and `<!-- /walkthrough:steps -->`: the build
writes it from `steps.json`.

## 9. Build and check

```sh
npx @skillsaw/cli walkthrough build docs/walkthroughs/<date>-<slug>/index.html
npx @skillsaw/cli walkthrough check docs/walkthroughs/<date>-<slug>/index.html
```

Correct each problem of the check, then build and check again until it prints `ok`. For one
file to send, build with `--inline`: it also writes `index.inline.html`. Do not edit or commit
that copy; add it to `.gitignore`.

## 10. Result

Tell the user:

- For each feature, the page path. Also that `index.html`, `steps.json`, `shots/` and
  `video/timeline.json` are ready to commit. The MP4 is not for git.
- For each video: its path and its length. Also the engine and the voice.
- Each change of the work that no feature shows.
- Each assumption that you made with no question.
- With a PRD that has screens: offer to set one `a.walkthrough` link for each page (a relative
  `href`) and to run `prd build`.
- How to update the screenshots: the capture command (with `--video` for a video), then build.

A new page is `draft`; the others are `in-review`, `approved` and `superseded`. To change the
status, change `data-status` and the tag text in the header, add a changelog row, and build.
