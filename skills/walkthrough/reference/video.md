# The narrated video

`walkthrough capture --video` records the flow while it takes the same screenshots, and a voice
speaks each step. The result is one MP4 file (H.264 and AAC, 1920×1080, 30 frames each second),
with captions, chapters and a transcript. A tour shows the video under its tabs; a page with no
`flows` shows it in a **Video** tab.

## What the video has

- **Title card**: the logo, the flow name and the spoken `intro`, for the audio plus the pause
  (3 s or more).
- **The flow**: the real run, at the speed of the narration.
- **Pointer**: an arrow to the highlighted control before the voice names it, and to each
  action, with a ring on a click.
- **Highlight**: the numbered box, while the narration names the control.
- **Zoom**: a slow zoom to the part of the page with the highlighted control, and back.
- **Bar**: the number and the title of the step, at the bottom.
- **End card**: the spoken `outro`, and `video.helpUrl` or the words "the help guide in this
  walkthrough". No repo path.

To change them, run
`npx @skillsaw/cli walkthrough video set [--aids pointer,highlight,zoom,bar] [--cards|--no-cards] [--pause MS]`.
`--aids` lists the aids that are on. The profile keys are `walkthrough.video.cards`,
`walkthrough.video.aids.<aid>` and `walkthrough.video.pause` (default 600 ms).

The frame shows one pixel for each CSS pixel of the profile viewport. A viewport larger than
about 1840×968 gets smaller and soft.

## Write narration for the ear

The voice speaks `intro`, the `narration` of each step (or its `help`), then `outro`. Write
each text to the level of `video.detail`:

- `brief`: one short sentence, the action only. Good: "Select Save note." Bad: "Now we are
  going to go ahead and save the note that we typed by clicking the button."
- `standard`: the action and what the user sees. Good: "Type your note in the New note field.
  Then select Save note. The message Note saved shows." Bad: "The textarea with the id text gets
  the value, then the form submits." (code names)
- `detailed`: also the reason, the tips and the warnings. Good: "Type your note in the New note
  field. Keep it short: the list shows the first line only. Then select Save note." Bad: "Type
  your note. Tip: short. Warning: none." (no full sentences)

Rules for each level:

- Write sentences of 15 words or fewer.
- Name the control as the screen shows it: "select **Save note**".
- Say the action first, then the result.
- Do not read the screen word for word. Do not say "click here" or "as you can see".
- Do not put a secret in a text. The CLI and `check` refuse a text that looks like one.
- Write a number as the voice must say it ("three steps") if the engine reads digits badly.
- Keep a narration under 30 seconds (about 75 words), or divide the step. `check` reports it.
- Keep `intro` to one or two short sentences, about 4 to 6 seconds. A long `intro` gives a long
  card.

The voice starts a step after its actions and all their waits, so the first sentence can say
the result: "The fetch failed." The `after` actions come after the narration, so end with the
next action: "Select Retry." The screen holds until the narration ends, plus the pause.

## Pronunciation

`walkthrough.pronunciations` in `.skillsaw/config.json` changes how the voice says a word. The
captions and the transcript keep the word of `steps.json`. You cannot hear the voice, and a
guess can make a correct word wrong. So:

1. Read the phonemes (IPA). Only Piper supports this:

   ```sh
   npx @skillsaw/cli walkthrough voice phonemes "Welcome to Lumen."
   ```

2. Show the phonemes to the user, make a sample, and ask the user to listen to it.
3. Add a pronunciation only when the user heard the sample and says that a word is wrong:

   ```sh
   npx @skillsaw/cli walkthrough voice say Lumen "Loo-men"
   npx @skillsaw/cli walkthrough voice samples <dir> --text "Welcome to Lumen." --voice <voice>
   ```

4. Change the entry until the user agrees.

## The files

Commit `steps.json` and `video/timeline.json` (the chapters, the captions, the engine and the
voice). Do not commit the MP4, `video/poster.png`, `video/captions.vtt`, `video/cache/` (one WAV
for each text) or `video/samples/`. Add these lines to `.gitignore`, with the walkthrough folder
of the repo:

```text
docs/walkthroughs/*/video/*.mp4
docs/walkthroughs/*/video/poster.png
docs/walkthroughs/*/video/*.vtt
docs/walkthroughs/*/video/cache/
docs/walkthroughs/*/video/samples/
docs/walkthroughs/*/video/work/
```

A second capture makes the audio again only for a changed text, engine, voice or model.

## Speech engines

- `piper` (the default): the text stays on the computer. It needs `pipx install piper-tts` and a
  voice: `walkthrough voice install en_US-ryan-medium` (about 60 MB). With no voice in the
  profile, Piper uses that voice, else the first voice of the language.
- `system`: the text stays on the computer. macOS `say`, or `espeak-ng` on Linux. Not on
  Windows.
- `openai`: the text goes to `api.openai.com`. It needs `OPENAI_API_KEY` and consent.
- `elevenlabs`: the text goes to `api.elevenlabs.io`. It needs `ELEVENLABS_API_KEY` and consent.

With no Piper or no Piper voice for the language, the CLI uses the system voice and says so. The
CLI never installs a program, and downloads a Piper voice only with `walkthrough voice install`.
`walkthrough voice consent <engine>` records the engine, the person and the date in
`walkthrough.video.cloudConsent`. The CLI reads a key from its environment variable only, and
never writes it. `SKILLSAW_PIPER` and `SKILLSAW_PIPER_VOICES` give the path of `piper` and of its
voices.

## Check a video

1. Run `walkthrough check <page>` for the narration problems.
2. Open the **Video** tab and play each chapter. Open the page from the file, or from a server
   with HTTP Range requests (`npx vite preview --outDir .` at the repo root). With no Range
   requests (Python's `http.server`), each chapter starts at 0:00.
3. Look at the step where a secret goes into a field. The field must be grey in each frame.
4. Read the transcript. Each line must agree with the sound.
5. Ask the user to listen to the product name and to each word that a voice can say badly.

## Problems

- "the video needs ffmpeg": give the user the install command of the message.
- "Piper is not ready": install Piper and a voice, or accept the system voice.
- "No person gave consent": ask the user, then run `walkthrough voice consent <engine>`.
- "The video file … is not on this computer": git does not keep the MP4. Run `capture --video`,
  then the build.
- A step holds for a long time: its narration is long.
- The cards show the product name in the wrong case: they show the livery name, and `check`
  warns about it. Run `livery set --name`.
