# The steps file

`steps.json` is in the folder of the walkthrough, next to `index.html`. The team commits it.
`npx @skillsaw/cli walkthrough capture <dir>` runs it. The CLI checks the file and gives one
line for each problem.

## Example

```json
{
  "audience": "both",
  "phone": false,
  "allowOrigins": [],
  "steps": [
    {
      "id": "sign-in",
      "title": "Sign in",
      "actions": [
        { "goto": "/login" },
        { "fill": { "label": "Email" }, "value": "qa@example.com" },
        { "fill": { "label": "Password" }, "value": { "env": "WALKTHROUGH_PASSWORD" } }
      ],
      "highlight": { "role": "button", "name": "Sign in" },
      "after": [{ "click": { "role": "button", "name": "Sign in" } }],
      "expected": "The form has the email address, and the password shows as dots.",
      "expectedAfter": "The dashboard shows, with the name of the account in the header.",
      "help": "Enter your email address and your password. Then select Sign in.",
      "tip": "Your browser can keep the password for you.",
      "warning": "Five incorrect passwords lock the account for 15 minutes."
    },
    {
      "id": "dashboard",
      "title": "See the dashboard",
      "actions": [{ "waitFor": { "role": "heading", "name": "Dashboard" } }],
      "expected": "The dashboard lists the open orders.",
      "help": "The dashboard shows your open orders."
    }
  ]
}
```

## The file

| Key | Value |
|-----|-------|
| `audience` | `qa` (test script), `users` (help guide) or `both` (the two as tabs). Necessary. |
| `phone` | `true`: the capture also makes `shots/phone/` at 390×844, and the page uses it at phone width. Default `false`. |
| `allowOrigins` | Origins other than the base URL that a `goto` can open, for example `["https://id.example.com"]`. Default: none. |
| `steps` | The steps, in sequence. One step gives one screenshot. |
| `video` | Optional. A walkthrough with this object has a narrated video (`capture --video`) and a **Video** tab. `detail`: `brief`, `standard` (the default) or `detailed`: the level that the narration is written to. `language`: the locale of the voice, for example `en-US`; empty: the locale of the profile. `helpUrl`: the published URL of the help guide, `http` or `https`; the end card shows it. Empty: the end card tells the viewer in words that the help guide is in this walkthrough. |
| `intro` | Video: the full text that the title card shows and the voice speaks: one or two short sentences, about 4 to 6 seconds. The card lasts as long as this audio, plus the pause. The check needs it when the cards are on. |
| `outro` | Video: the summary that the voice speaks on the end card. The check needs it when the cards are on. |

## A step

| Key | Value |
|-----|-------|
| `id` | Lower-case words with hyphens. Use each id one time. The screenshot is `shots/NN-<id>.png`. Necessary. |
| `title` | The heading of the step. Necessary. |
| `actions` | The actions before the screenshot. |
| `settle` | The wait after `actions` and before the screenshot. `"animations"` (the default): until no CSS animation and no transition runs. A number of milliseconds (10000 at most): a fixed wait. `0`: no wait. |
| `highlight` | The element to mark on the screenshot: an outline in the accent colour and the number of the step. The capture scrolls it to the centre of the viewport. |
| `after` | The actions after the screenshot, usually the click on the element of `highlight`. |
| `expected` | Test script: what the tester sees after `actions`. It is true at the time of the screenshot, so the screenshot shows it. The check needs it for `qa` and `both`. |
| `expectedAfter` | Test script, optional: what the tester sees after the `after` actions. The screenshot of this step does not show it; usually the screenshot of the next step does. Only for a step that has `after`. |
| `help` | Help guide: the instruction for the user. An empty line starts a new paragraph. The check needs it for `users` and `both`. |
| `tip`, `warning` | Help guide: one tip and one warning. The warning shows before the instruction. |
| `narration` | Video, optional: the text that the voice speaks during the step, written for the ear (`video.md`). Empty: the voice speaks `help`. The CLI refuses a text that looks like a password, a token or a key. The check reports a text with more than 30 seconds of audio (about 75 words). |

The sequence of one step is: `actions`, the wait for the page, `settle`, the screenshot,
`after`. The wait for the page is automatic: the `load` event, the fonts and each stylesheet.
A stylesheet that does not load fails the step, and the message names its URL.

### What the test script shows, and when each text is true

The test script shows a step in the same sequence:

| Part of the page | Comes from | True at this time |
|------------------|------------|-------------------|
| **Do this** | `actions` | The tester does these first. A step whose `actions` are only `waitFor` checks shows "No action. Look at the page." |
| **You see**, with the screenshot | `expected` | After `actions`, before `after`. The text and the screenshot show the same moment. |
| **Then** | `after`, then `expectedAfter` | The tester does the `after` actions after the comparison with the screenshot. `expectedAfter` is true after them. |

A `goto` shows as the full address: the base URL of the profile with the path. A change of the
base URL makes the page old, and the check tells you to build again.

The build does not change the text of a step. It writes straight quotation marks (`"Save"`) in
the instructions that it makes, so use straight marks in your text too.

### Two steps on one screen

Two steps can show the same screen. Use this when the first step is a check of the initial
condition and the second step is an action: each step has its own `highlight` and its own
`expected`.

### A short visual effect

If the app marks a change for a short time (a flash, a fade, a moving chart), a `waitFor` can
return while the effect runs, and two captures give different screenshots. Thus each step
has a `settle`, and its default is `"animations"`: the capture waits until no CSS animation
and no transition runs, then for one animation frame. The longest wait is `actionTimeout` of
the profile. An animation that repeats with no end does not count.

- A number of milliseconds is for an effect that a script makes with a timer:
  `"settle": 400`.
- `"settle": 0` turns the wait off for one step.
- The profile key `walkthrough.settle` is the default for each step that has no `settle`:
  `"animations"`, a number of milliseconds, or `0`. Set it with
  `npx @skillsaw/cli walkthrough profile set --settle animations` (or a number).

## An element

Give one of these keys. Use the first one in the table that finds the element.

| Key | Finds | Example |
|-----|-------|---------|
| `role` (with `name`) | An element by its ARIA role and its accessible name | `{ "role": "button", "name": "Save" }` |
| `label` | A form field by its label | `{ "label": "Email" }` |
| `text` | An element by its text | `{ "text": "Order saved" }` |
| `placeholder` | A field by its placeholder | `{ "placeholder": "Search" }` |
| `testId` | An element by `data-testid` | `{ "testId": "order-row" }` |
| `css` | An element by a CSS selector | `{ "css": "#total" }` |

Optional keys: `"exact": true` (the full text, with the same capital letters) and `"nth": 0`
(which match to use when there are many, from 0).

## An action

An action has one of these keys.

| Action | Does |
|--------|------|
| `{ "goto": "/path" }` | Opens a page. Its time limit is `navigationTimeout` of the profile (60 seconds by default), not the limit of the other actions. The path is below the base URL of the profile. A full URL must be below the base URL, or its origin must be in `allowOrigins`. |
| `{ "click": element }` | Clicks the element. |
| `{ "fill": element, "value": "text" }` | Enters text into a field. |
| `{ "fill": element, "value": { "env": "NAME" } }` | Enters the value of an environment variable. Use it for each secret. |
| `{ "press": "Enter" }` | Presses a key. Add `"on": element` to press it in one element. |
| `{ "select": element, "value": "Option" }` | Selects an option of a `select`, by its value or its label. |
| `{ "hover": element }` | Moves the pointer to the element. |
| `{ "check": element }`, `{ "uncheck": element }` | Selects or clears a checkbox or a radio button. |
| `{ "scroll": element }` | Scrolls the element to the centre of the viewport, clear of a sticky header. Add `"block": "start"` or `"block": "end"` to put it at the top or the bottom (`"center"` is the default). |
| `{ "waitFor": element }` | Waits until the element shows. Use it after an action that loads data. Add `"state"` for a different condition: `"visible"` (the default), `"hidden"` (the element is gone, for example a "Saving" message), `"enabled"` or `"disabled"` (a button or a field). |
| `{ "wait": 500 }` | Waits a number of milliseconds, 10000 at most. Use `waitFor` if you can. |

There is no action that runs code in the page and no action that uploads a file.

## Secrets

The CLI refuses a steps file that has a secret as text: a `fill` of a field with a name such
as "Password", "Token" or "API key", a value that looks like a key, or a URL with a password
or a token. Use `{ "env": "NAME" }`. If the field is not a secret (for example a search for
the word "token"), use a different element key, such as `placeholder` or `css`.
