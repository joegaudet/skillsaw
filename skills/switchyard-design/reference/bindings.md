# The design files and the UI bindings

A design is three files in one folder. `switchyard design new` copies a starter that passes
`check`: a small save machine. Two full examples are in the Switchyard repo, in
`docs-app/designs/`.

| File         | What it holds                                                                                                  | Source of                                                                                |
| ------------ | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `machine.ts` | The Switchyard model: state enums, regions, `@transition` methods, guards, emits                               | The chart, the XML and each other target. The JSDoc gives the default notes and reasons. |
| `design.ts`  | `defineDesign({...})` from `@switchyard-ts/cli/design`: the words and the wiring that the model does not carry | Events, actions, inputs, tours, extra notes and reasons                                  |
| `ui.html`    | A fragment of HTML: the rendered UI, with `data-*` bindings                                                    | The _Rendered UI_ frame                                                                  |

## Words: one source for each

- **A state's note.** The JSDoc on the state value (`/** The API saves the form. */ static Saving = ...`)
  or, for a region, on its enum class. The first sentence is the summary; all of it is the body.
  Add `notes.<key>` in `design.ts` to replace the title, summary or body, or to add `reqs` and
  `paths`. The key is the state path with `.` and `-` replaced by `_` (`menu.color-picker` →
  `menu_color_picker`; the machine is `root`).
- **A transition's reason.** The JSDoc on the event method. When one event does different things
  from different states, add `reasons["event@source"]` (`"pressEscape@menu.color-picker"`).
- **An action.** Every emitted event (`this.emit(this.saveForm)`) and every named entry, exit or
  transition action needs one line in `actions`: what the app does when it runs.

`check` fails when a state has no note, a transition has no reason, or an action has no line.

## Events

`events` groups every event of the machine for the console. Each entry:

| Field  | Use                                                                                                                                       |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `say`  | What makes the event happen, for a person ("A click on Save").                                                                            |
| `args` | The arguments: an array, or `(ctx) => [...]` to read the UI (the selected text).                                                          |
| `via`  | For a plain method that is not a `@transition` (it decides which events to send): the events it can send. The chart lights them on hover. |
| `can`  | For a plain method: when it does something. Transition events use `machine.can`.                                                          |
| `call` | Calls something other than `machine[name](...args)`.                                                                                      |

Each event of the machine must be in a group, or named by some `via`.

## The page header

`status` (Draft, In review, Approved), `owner` and `changelog` fill the page header. The first
changelog row is the created date; the last is the updated date. `links` adds links to the
spec and the code. A link must be an `http(s)` URL or a relative path.

## Inputs

`inputs` are values the machine reads but does not own (the mode of another machine, a
permission). A boolean is a checkbox; a string with `options` is a select. `sends` names an
event to send after a change (`mode` sends `modeChanged`). Inputs that `ui.html` does not bind
show in a strip above it.

## Tours: walkthroughs that are also checks

Each `tours[]` entry is a walkthrough on the page and a check in the build. A step has `say`,
and optional `send`, `args`, `input` (changes before the event), `expect` (`{ region: "state" }`
after the event) and `emits` (events it must emit). A tour can carry the requirement ids it
proves (`reqs: ["FR-2"]`), when a spec has such ids. Write the tours first: they are the failing tests of the design. The build runs a tour with no
page, so a step that sends an event whose `args` is a function must give its own `args`.

## UI bindings (`ui.html`)

| Attribute                                               | On                   | Effect                                                                                                                                        |
| ------------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `data-send="event"`                                     | any element          | A click sends the event. `data-args='["Item 3"]' (JSON) gives the arguments; else the event's `args`. Dimmed when the event does nothing now. |
| `data-on="pointerenter:showHint pointerleave:hideHint"` | any element          | Each DOM event sends a machine event.                                                                                                         |
| `data-when="menu.open save.saving"`                     | any element          | Shown only while one of these states is on.                                                                                                   |
| `data-when-not="save.saving save.failed"`               | any element          | Hidden while one of these states is on.                                                                                                       |
| `data-text="Range"`                                     | any element          | Its text is the `watch` value of that name.                                                                                                   |
| `data-input="mode"`                                     | `select` or checkbox | Shows and changes the input.                                                                                                                  |
| `keys` in `design.ts`                                   | the UI               | A key pressed in the UI (`Escape`) sends the event. A text field keeps its keys, but not Escape.                                              |

The page connects the UI to the machine both ways: a hover on a control lights its transitions
on the chart and its console button; a hover on a part shown by `data-when` lights that state; a
click on a state in the chart (or a state line in the XML) outlines the UI parts that show in it.

`check` fails on a binding that names an event, a state, an input or a watch value that does not
exist.

The page gives these classes a style: `sd-pop` (a popover, with an absolute position in the
UI), `sd-item` (a menu row), `sd-btn` with `primary` and `small`. Use the UI tokens, which
change with the light and dark themes: `var(--ui-ink)`, `var(--ui-muted)`, `var(--ui-line)`,
`var(--ui-surface)`, `var(--ui-sunk)`, `var(--ui-accent)`, `var(--ui-accent-soft)`,
`var(--ui-on-accent)`, `var(--ui-danger)`, `var(--ui-ok)`, `var(--ui-radius)`,
`var(--ui-radius-sm)` and `var(--ui-shadow)`. Do not use fixed colors: they break one of the
themes. Put a `<style>` element in `ui.html` for your own classes, and give them a prefix
(`ed-` for an editor). `ui.html` cannot contain a `<script>`.

## Scripts, for what bindings cannot say

`setup(ctx)` runs once: wire gestures that need code (a drag, a text selection). `draw(ctx)` runs after
each event: put popovers in position, mark the selected text. `ctx` has `machine`, `input`, `root` (the UI),
`store` (free state, cleared on Start again), `send(event, ...args)` and `render()`. Keep page
state in `ctx.store`, so Start again clears it. Start again does not clear a module variable.
