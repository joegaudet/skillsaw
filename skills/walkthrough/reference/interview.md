# Interview: walkthrough

The method is in `skillsaw-interviews.md`. Read the sources first, then ask only the gaps.
One flow is a medium task: 4 to 10 questions. With a capture profile in the repo, 0 to 3 are
usual. A flow with a video is a large task: 11 to 20 questions. With a profile and a voice in
the repo, 3 to 6 are usual.

## Sources to read first

- The request of the user: the flow and the readers.
- `npx @skillsaw/cli walkthrough profile show`: the profile. Exit code 0: skip all the profile
  questions.
- The PRD of the feature (`docs/prd/`): the flow, the acceptance criteria and the roles. If
  there is no PRD, the feature one-pager (`docs/one-pagers/`): the flow and the UI examples.
- The routes, pages and components of the flow: the screens, and the labels and roles of the
  controls.
- The end-to-end tests: the selectors, the sign-in and the seed data.
- `package.json`, `Makefile`, `README`: the start command, the port and the seed command.
- `.skillsaw/config.json`: the `walkthrough` profile, the `docs` folders and the livery.

## Question bank

The option that you recommend is first.

### Questions about the document

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| Which flow does this document show? | The flow of the newest PRD or one-pager (recommended); the flow of the current branch; a flow that the user names | The request names the flow | The steps, the title and the slug |
| Who reads it? | QA and end users (recommended: one capture gives the two documents); QA only; end users only | The request says "test script", "QA", "help", "guide" or "users" | `audience` in `steps.json`: `both`, `qa` or `users` |
| Where does the flow start and where does it end? | From the first page after sign-in to the result that the acceptance criteria name (recommended); from sign-in; a start and an end that the user names | The PRD or the request gives the two | The first step and the last step |
| Which role or account does the reader use? | The role with the fewest permissions that can do the flow (recommended); an administrator; a role that the user names | The app has one role, or the PRD names the role | The sign-in steps, **Before you start**, the profile |
| Which data must be there before the first step? | The seed data of the repo (recommended); data that the steps make; data that the user makes by hand | The flow needs no data, or the end-to-end tests show the data | `seed` in the profile, **Before you start**, the first steps |
| Desktop only, or phone width too? | Desktop only (recommended: one set of screenshots); desktop and phone | The app has no phone layout, or the request names the devices | `phone` in `steps.json` |
| Which paths does the test script cover? | The main path only (recommended); the main path and the error paths of the acceptance criteria | The readers are end users only. Also skip when the flow has no PRD and no one-pager: use the main path only, and record it as an assumption. | The number of steps, the `expected` texts |
| Which words do the users use for the things in this flow? | The labels of the UI (recommended); the words of the PRD; words that the user gives | The readers are QA only. Also skip when the flow has no PRD and no one-pager: use the labels of the UI, and record it as an assumption. | The `help` texts and the step titles |
| One file to send, or a folder to commit? | A folder in the repo (recommended: the screenshots are files); one file with the screenshots in it | The user did not speak of mail, chat or a ticket | `--inline` on the build |

### Questions about the video

Ask the first question only when the request does not say "video" or "no video". Ask the other
questions only when the answer is a video. `reference/video.md` tells you how each answer
changes the narration.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| Do you also want a narrated video of the flow? | No video (recommended when the readers are QA only: the test script is sufficient); a video with a voice, from the same capture (recommended for end users) | The request says "video" or "no video" | `video` in `steps.json`; with no video, skip the next questions |
| Who watches the video? | The readers of the help guide (recommended); new users who do not know the app; a team that reviews the feature | The answer to "Who reads it?" is end users only | The words of the narration and the detail level |
| How much does the voice say at each step? | `standard`: the action and what the user sees (recommended); `brief`: one short sentence, the action only; `detailed`: also the reason, the tips and the warnings | The user named a length or a level | `video.detail` in `steps.json`, and each `narration` |
| In which language does the voice speak? | The language of the UI (recommended: name it); a different language | The UI has one language and the locale of the profile agrees with it | `video.language` in `steps.json`, and the voices of the samples |
| Which speech engine makes the voice? | Piper, on this computer (recommended: no account, and no text leaves the computer); the system voice of the computer; OpenAI or ElevenLabs, in the cloud (only when its key is in the environment: name the key) | `walkthrough doctor` shows one local engine only and no cloud key, or the profile has `walkthrough.video.engine` | `voice set --engine`. For Piper with no voice: ask before `voice install`, because it downloads about 60 MB. |
| May the CLI send the narration text to `<host>`? | No: use a local engine (recommended); yes, I agree for this repo | The engine is local, or `walkthrough.video.cloudConsent` has the engine | `voice consent <engine> --who "<name>"`. Without consent, the CLI refuses the cloud engine. |
| Which voice do you like? | Play the samples of `voice samples`, and list each voice with its file (recommended: the first one); a different voice of `voice list` | The profile has `walkthrough.video.voice` | `voice set --engine <engine> --voice <voice>` |
| Does the voice say the product name correctly? Listen to the sample. | Yes (recommended when the user heard the sample and it is correct); no: say how it must sound | The name is a common word, or `walkthrough.pronunciations` has it | Only when the user heard it and says that it is wrong: `voice say <name> "<how>"`, then `voice phonemes` and a new sample with `--text` to confirm |
| Which visual aids does the video show? | All: pointer, highlight, zoom and the step bar (recommended); all but the zoom; none | The user did not speak of the look of the video | `walkthrough video set --aids pointer,highlight,zoom,bar` (list the aids that are on) |
| Does the video have a title card and an end card? | Yes (recommended: the name of the flow at the start, the summary at the end); no | The user did not speak of the start or the end | `walkthrough video set --cards` or `--no-cards`, and `intro` and `outro` in `steps.json` |
| How fast is the video? | Normal: a pause of 0.6 seconds after each step (recommended); slow: 1.5 seconds; fast: 0.2 seconds | The user did not speak of the speed | `walkthrough video set --pause MS` (milliseconds) |

### Questions about the profile

Ask these only when `walkthrough profile show` gives exit code 1. Save the answers with
`walkthrough profile set`. Later runs use the profile.

| Question | Options | Skip when | Changes |
|----------|---------|-----------|---------|
| Which command starts the app? | The dev script of the repo (recommended: name it); a different command; the user starts the app | The repo has one clear start script and the user did not disagree | `--start-command`, and `--start` on the capture. The command is one program and its arguments, with no shell: for a script that has `&&`, name a script file (SKILL.md, section 3). |
| What is the address of the app? | The address that the dev script prints (recommended: name it); a staging address; a different address | The repo config or the README gives the address | `--base-url` |
| How does the capture sign in? | The steps sign in through the form, with the password in an environment variable (recommended: it shows the real sign-in); a saved session in a storage state file (for single sign-on or two-factor sign-in); no sign-in | The flow needs no account | `--sign-in`, `--storage-state`, the first steps |
| Which environment variables hold the name and the password of the test account? | `WALKTHROUGH_USER` and `WALKTHROUGH_PASSWORD` (recommended); the variables of the end-to-end tests; names that the user gives | Sign-in is `none` or `storage-state` | The `env` names in `steps.json`. Ask for the names only, not for the values. |
| How does the seed data get into the app? | The seed command of the repo (recommended: name it); the data is there already; the steps make it | The flow needs no data | `--seed` |
| Which viewport and language? | 1280×800 at scale 2 in `en-US` (recommended); a different size or locale | The user did not ask for a size or a language | `--viewport`, `--scale`, `--locale` |

## Record

Put each question, its answer and its source into the table of `#interview` of the page.
Record a question by its text, not by a number. The source is "User", "Code" (with the path),
the name of a document, or "Assumption" (`skillsaw-interviews.md`, section 5). When the user
says "no questions", use the recommended option for each gap and record it with the source
"Assumption".
