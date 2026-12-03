# The markup of a one-pager

`npx @skillsaw/cli one-pager new` writes the skeleton. This file gives the markup that
`one-pager check` reads, and the classes that the build styles.
[example/index.html](example/index.html) is one complete page.

Do not edit the text between `<!-- skillsaw:style -->` and `<!-- /skillsaw:style -->`, or between
the two `skillsaw:script` comments. The build replaces it.

## What `check` needs

| Part | Rule |
|------|------|
| Header | An `h1`, a `p.lead` with text, and `dd[data-meta="status"]` with a `span.tag` and a `data-status` from the status list. Also `dd[data-meta="owner"]` with text, and `dd[data-meta="prd"]` with text ("None", or a relative link to the PRD). The command `prd new --one-pager` writes the link, so do not edit the cell by hand. |
| The seven sections | `section#change`, `#codebase`, `#release`, `#interface`, `#risks`, `#migrations`, `#infrastructure`, in this order. Each has an `h2` and text. |
| `#codebase` | One path or more in a `<code>` element. |
| `#release` | `ol.steps` with one `li` for each step. Each `li` has `[data-part="ships"]` and `[data-part="rollback"]` with text. The section has one `[data-part="no-return"]` with text. |
| `#examples` | Optional. If it is absent, `section#interface` must have `data-ui="none"`. If it is there, see "UI examples". |
| `dd[data-meta="review"]` | Optional. `review new --from-one-pager` adds it with the link to a design review. The `check` command makes sure that each link points to a review that names this one-pager, and that the page links each such review. |
| `#interview` | A table (`table.interview`) with one row or more of three cells: question, answer, source. The source is "User", "Code", the name of a document, or "Assumption". |
| `#changelog` | A table with one row or more of three cells: date, author, change. |
| Placeholders | No element has the class `todo`. |

## Header

```html
<dl class="meta">
  <div><dt>Status</dt><dd data-meta="status" data-status="in-review"><span class="tag">In review</span></dd></div>
  <div><dt>Owner</dt><dd data-meta="owner">Sam Rivera</dd></div>
  <div><dt>Date</dt><dd data-meta="date">2026-03-01</dd></div>
  <div><dt>PRD</dt><dd data-meta="prd">None</dd></div>
  <div><dt>Draft PR</dt><dd data-meta="pr"><a href="https://example.com/pull/12">#12</a></dd></div>
</dl>
```

The first sentence of `p.lead` shows in the index of the one-pagers.

## Concept tiles (in `#change`)

Use 2 to 6 tiles. Each tile is one concept or one decision, with its reason.

```html
<div class="grid concepts">
  <div class="card"><span class="id">1</span><h3>One queue for each title</h3><p>A hold is on the title. Each copy of the title can fill it.</p></div>
</div>
```

## UI examples (`#examples`)

Put the section after `#change`. It has one `.tabs` bar with `data-group="ui"`, and one
`.tab-panel` for each button. The order of the tabs is the order of the release steps. A tab
button can name its release steps in a `<span class="pr">`:

```html
<button data-tab="place-hold"><span class="id">1</span>Place a hold<span class="pr">Steps 1 and 2</span></button>
```

Each panel has:

- A `.viewer` with a `.viewer-bar`. The bar has a `p.viewer-say` that says what the page shows,
  and an "Open full page" link with the same path as the `iframe`.
- An `iframe` with `src="ui/<name>.html"`. The file must exist.
- A `.hood` part: the models and how the slice works.

[ui.md](ui.md) shows the markup and tells how to write the mock-up page.

## Under the hood (`.hood`)

Models: one `.entity` for each model. Mark a new model with the class `new`, and each field with
`li.new` or `li.changed`.

```html
<div class="models">
  <div class="entity new"><h4>Hold <span class="tag">new</span></h4><ul><li class="new">title_id, reader_id</li></ul></div>
  <div class="entity"><h4>Copy</h4><ul><li>branch_id</li><li class="changed">state <small>adds on_hold_shelf</small></li></ul></div>
</div>
```

How it works: one `li` for each step, with the place in the system and the event.

```html
<ol class="flow">
  <li><span class="where">POST /api/holds</span><div><b>The server checks the hold</b>A reader can have one active hold for each title.</div></li>
</ol>
```

A feature with no UI examples can put a `.hood` part into `#change`.

## Release logistics (`#release`)

```html
<ol class="steps">
  <li>
    <h3>Readers place holds</h3>
    <dl class="parts">
      <dt>Ships</dt><dd data-part="ships">The "Place hold" button, behind the flag <code>hold_queue</code>.</dd>
      <dt>Rollback</dt><dd data-part="rollback">Set the flag to off.</dd>
    </dl>
  </li>
</ol>
<div class="callout warn" data-part="no-return"><p><strong>No rollback after:</strong> the migration of step 4.</p></div>
```

- Write the rollback as an instruction that a person can do: the command, the flag or the revert.
- If a step has no rollback, say "Not possible" and give the reason.
- If each step has a rollback, the `no-return` callout says "Each step has a rollback."

## A section that does not apply

Keep the section and its `h2`. Write one explicit sentence:

```html
<section id="interface" data-ui="none">
  <h2>Interface components</h2>
  <p>Nothing changes for end users.</p>
</section>
```

## Tables, callouts and tags

Use the classes of the base styles: `.table-wrap` around each `table`, `.callout` (also `.warn`,
`.bad`, `.ok`), `.grid` with `.card`, `.tag`, `.id` and `code`. Colour comes from `--accent` and
the base variables only. Do not write a hex colour.
