# The narrated video

`walkthrough capture --video` records the flow in the browser while it takes the screenshots.
A voice speaks the narration of each step. The result is one MP4 file next to the page, with
captions, chapters and a transcript in the **Video** tab of the page.

## What the video has

| Part | What it is | Profile key to turn it off |
|------|------------|----------------------------|
| Title card | The logo, the name of the flow and the `intro` text, spoken. It lasts as long as the audio of `intro`, plus the pause: 3 seconds or more. | `walkthrough.video.cards` |
| The flow | The real run of the steps, at the speed of the narration. | |
| Pointer | An arrow that goes to the highlighted control when the highlight shows, before the voice names it, and to each control of an action, with a ring on each click. | `walkthrough.video.aids.pointer` |
| Highlight | The numbered box in the accent colour, while the narration names the control. | `walkthrough.video.aids.highlight` |
| Zoom | A slow zoom to the part of the page that contains the highlighted control, and back. | `walkthrough.video.aids.zoom` |
| Bar | The number and the title of the step, at the bottom of the frame. | `walkthrough.video.aids.bar` |
| End card | The `outro` text, spoken, and where the help guide is: `video.helpUrl` of `steps.json`, or the words "the help guide in this walkthrough". It shows no repo path. | `walkthrough.video.cards` |

The file is H.264 video and AAC audio, 1920×1080 at 30 frames each second.

To change the aids, the cards or the pause, run
`npx @skillsaw/cli walkthrough video set [--aids pointer,highlight,zoom,bar] [--cards|--no-cards] [--pause MS]`.
`--aids` lists the aids that are on. Each other aid is off.

**The zoom.** The zoom does not cut the page at a random place. It shows the nearest element
that contains the control and is as wide as the zoomed view, with a margin of 24 CSS pixels. The
edge of the view thus falls between the parts of the page, for example between the navigation
and the main column, and not through a word. When that element is the full page, the zoom shows
the element in it that contains the control, for example a form. The zoom is usually 1.3 or
less. When the view then touches one side of the page, and its other edge falls in a column next
to the element, the zoom goes up to 1.5 so that this edge falls on the margin of the element. A
zoom of less than 1.05 is not done.

**The picture.** The page is in the frame at the size of the viewport of the profile: one pixel
of the frame for each CSS pixel. A 1280×800 viewport thus has sharp text and no distortion, with
the paper colour round it and the bar below it. A viewport that is larger than about 1840×968
gets smaller to fit. The screenshots keep the viewport and the scale of the profile. Playwright
cannot record a page larger than its viewport, so the CLI does not scale the page up: a larger
page is soft.

## Write narration for the ear

Each step can have `narration`: the text that the voice speaks. A step with no `narration`
speaks its `help` text. The voice speaks `intro` on the title card, and `outro` on the end card.

Rules for each level:

- Write short sentences: 15 words or fewer. The ear cannot go back.
- Name the control as the screen shows it: "select **Save note**".
- Say the action first, then the result.
- Do not read the screen word for word. Do not say "click here" or "as you can see".
- Do not put a password, a token or a key in a text. `check` refuses a text that looks like one.
- Write a number as the voice must say it: "three steps", not "3 steps", if the engine reads
  digits badly.
- A narration that is longer than 30 seconds of audio (about 75 words) is a problem for
  `check`. Divide the step.

The voice starts a step when the actions of the step and their waits are complete: the `goto`,
the `waitFor`, the wait for the page and the `settle`. The reason: the narration tells what the
screen shows, and before the waits the screen can still show a loading state. Thus you can say
the result of the actions in the first sentence, for example "The fetch failed." for a step that
waits for "State: Failed". The `after` actions come after the narration, so the narration says
what the user does next: "Select Retry."

`video.detail` in `steps.json` records the level that the user chose. Write each text to it.

### `brief`: the action only

One short sentence for each step.

- Good: "Select Save note."
- Bad: "Now we are going to go ahead and save the note that we typed by clicking the button." (too
  long, and no new fact)

### `standard`: the action and what the user sees

- Good: "Type your note in the New note field. Then select Save note. The message Note saved
  shows."
- Bad: "The textarea with the id text gets the value, then the form submits." (names of code)

### `detailed`: also the reason, the tips and the warnings

- Good: "Type your note in the New note field. Keep it short: the list shows the first line
  only. Then select Save note."
- Bad: "Type your note. Tip: short. Warning: none." (notes, not sentences)

## Pronunciation

`walkthrough.pronunciations` in `.skillsaw/config.json` tells the voice how to say a word, for
example a product name. The CLI changes the word only in the text that goes to the engine. The
captions and the transcript keep the word as `steps.json` has it.

An agent cannot hear the voice. A guess can make a correct word wrong. Thus:

1. Read how the voice says the text. Piper prints its phonemes (IPA); the other engines do not
   support it:

   ```sh
   npx @skillsaw/cli walkthrough voice phonemes "Welcome to Lumen."
   ```

2. Show the phonemes to the user, and make a sample. Ask the user to listen to it one time.
3. Add a pronunciation only when the user heard the sample and says that a word is wrong:

   ```sh
   npx @skillsaw/cli walkthrough voice say Lumen "Loo-men"
   npx @skillsaw/cli walkthrough voice samples <dir> --text "Welcome to Lumen." --voice <voice>
   ```

4. Change the entry until the user agrees. `voice phonemes` uses the pronunciations too.

## The times in the video

The CLI makes the audio of each text first. Before the recording starts, it loads the first URL
of the steps one time in a page that it does not record, and waits until that page is ready. A
cold dev server is then warm for step 1. Then it runs the capture. At the start of each step, the
bar and the chapter of the step start. The capture runs the actions and their waits, and takes
the screenshot with the highlight. Then the pointer goes to the highlighted control and the
narration of the step starts. The capture holds the screen until the narration ends, plus the
pause (`walkthrough.video.pause`, default 600 ms). Then it runs the `after` actions, for example
the click on **Save**. After a click, the next step starts only when the ring of the click ends,
so the ring does not show under the bar of the next step. The CLI does not cut the video and
does not make it faster.

The title card lasts as long as the audio of `intro`, plus the pause, with 0.4 seconds of silence
before the voice, and 3 seconds or more. The CLI measures the audio, so a long `intro` gives a
long card. Keep `intro` to one or two short sentences: about 4 to 6 seconds.

The capture records the wall-clock time of the first frame that Playwright records, of the start
of each step and of its narration, and of each pointer move and click. The video is the title
card, then the browser video from the start of step 1, then the end card. Each audio file goes at the time
of its narration in that video. The captions and the chapters use the same times, so they agree
with the sound.

## The files

| File | In git |
|------|--------|
| `steps.json` | Yes. |
| `video/timeline.json`: the chapters, the caption cues, the engine and the voice. The build reads it. | Yes. It is small text. |
| `video/walkthrough.mp4` | No. |
| `video/poster.png`: the title card. The player shows it before it plays, when the file is there. | No. |
| `video/captions.vtt`: the captions, also in the page. | No. |
| `video/cache/`: one WAV file for each text. | No. |
| `video/samples/`: the voice samples. | No. |

Add these lines to `.gitignore` of the host repo (change `docs/walkthroughs` to the folder of
the repo):

```text
docs/walkthroughs/*/video/*.mp4
docs/walkthroughs/*/video/poster.png
docs/walkthroughs/*/video/*.vtt
docs/walkthroughs/*/video/cache/
docs/walkthroughs/*/video/samples/
docs/walkthroughs/*/video/work/
```

The cache key of a text is a hash of the text for the engine (after the pronunciations), the
engine, the voice and the model. A second capture thus makes only the changed texts again. The
picture is always recorded again in full.

## Speech engines

| Engine | Where the text goes | Needs |
|--------|---------------------|-------|
| `piper` (the default) | Nowhere: it runs on the computer. | `pipx install piper-tts`, and a voice: `walkthrough voice install en_US-ryan-medium` (about 60 MB, in `~/.local/share/skillsaw/piper-voices`). With no voice in the profile, Piper uses `en_US-ryan-medium` when it is installed, else the first voice of the language. |
| `system` | Nowhere. | macOS `say`, or `espeak-ng` on Linux. Not supported on Windows. |
| `openai` | `api.openai.com` | `OPENAI_API_KEY`, and consent. |
| `elevenlabs` | `api.elevenlabs.io` | `ELEVENLABS_API_KEY`, and consent. |

With no engine in the profile, the CLI uses Piper. When Piper or a Piper voice for the language
is not there, it uses the system voice and says so. The output of the capture and the page say
which engine made the audio.

The CLI never installs a program. It downloads a Piper voice only with
`walkthrough voice install`. A cloud engine needs consent in the repo:
`walkthrough voice consent <engine>` records the engine, the person and the date in
`walkthrough.video.cloudConsent`. The CLI reads the key from its environment variable only. The CLI
never writes it to a file, a log or a page.

`SKILLSAW_PIPER` can give the path of the `piper` program, and `SKILLSAW_PIPER_VOICES` the
folder of the voices.

## Check a video

1. Run `npx @skillsaw/cli walkthrough check <page>`. It reports the narration problems.
2. Open the page and the **Video** tab. Play each chapter. Open the page from the file, or
   from a server that supports HTTP Range requests, for example `npx vite preview --outDir .`
   in the repo root. Without Range requests, a browser cannot go to a time in the video: each
   chapter starts at 0:00. Python's `http.server` does not support Range requests.
3. Look at the step where a secret goes into a field. The field must be grey in each frame.
4. Read the transcript. Each line must agree with the sound.
5. Ask the user to listen to the product name and to each word that a voice can say badly.
   `voice phonemes` shows what Piper says, but only a person can confirm the sound.

## Problems and what to do

| Problem | What to do |
|---------|------------|
| "the video needs ffmpeg" | Install ffmpeg with the command in the message. `walkthrough doctor` shows the state of each tool. |
| "Piper is not ready" | Install Piper and a voice (see above), or accept the system voice. |
| "No person gave consent" | Ask the user. Then run `walkthrough voice consent <engine>`. |
| "the narration is about N seconds" | Make the text shorter, or divide the step into two steps. |
| The voice says a word badly | Add a pronunciation with `walkthrough voice say`. |
| The page says "The video file … is not on this computer" | Git does not keep the MP4. Run `capture --video`, then the build. |
| The video stops on a step for a long time | The narration of that step is long. The screen holds until the voice ends. |
| "the stylesheet <url> answered HTTP 404" | The dev server does not serve that path. Look at the `link` and at the static files of the server (SKILL.md, section 6). |
| The cards and the bar show the product name in the wrong case | They show the livery name as written. `walkthrough check` warns when it differs from the README title only in case. Run `livery set --name`. |
