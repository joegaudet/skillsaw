# User interface screens

The `#ui` section shows each screen that changes. A screen state shows one of these:

- **A mock-up page of the repo in an `iframe`.** Use the `ui/*.html` pages of the feature
  one-pager. The reader sees the same mock-up in the one-pager and in the PRD.
- **A screenshot or a sketch as an `img`**, with alt text. The file is next to the page (for
  example `screens/before.png`), or the `src` is a `data:image/…` URI.

A change with no screen replaces the figures and the walkthrough link with one line:
`<p class="no-ui">No UI change: the work is backend only.</p>`

## Markup

```html
<figure class="screen" id="ui-export" data-title="Export dialog" data-reqs="FR-1 FR-2"
        data-where="Notebook page, menu › Export as PDF. Each member who can read the notebook.">
  <span class="screen-title">Export of a 200-page notebook</span>
  <div class="screen-states">
    <div class="screen-state" data-state="current">
      <img src="screens/export-timeout.png" alt="The error page with the text 504 Gateway Timeout.">
    </div>
    <div class="screen-state" data-state="proposed">
      <iframe src="../../one-pagers/2026-11-02-notebook-export/ui/export-dialog.html"
              title="The export dialog at 62%, with a progress bar and the Download button"
              loading="lazy"></iframe>
    </div>
  </div>
  <ol class="pins">
    <li>The progress bar and the page count replace the browser spinner.</li>
    <li>Close does not stop the export.</li>
  </ol>
</figure>
```

| Piece | Rule |
|-------|------|
| `id`, `data-title` | Necessary. The id starts with `ui-`. |
| `data-where` | Necessary. Where the screen is, how people get to it, and who sees it. |
| `data-reqs` | The requirements that the screen shows. `check` verifies each id. |
| `.screen-state[data-state]` | `current` (shown as Before) and `proposed` (shown as After). |
| `img` | Alt text is necessary. A relative `src` must be a file in the repo. |
| `iframe` | A `title` is necessary. The `src` is a relative link to a page in the repo. A URL with a scheme is not permitted. `data-shape="phone"` gives a phone-size frame. |
| `ol.pins` | One item for each thing that changes on the screen: what it is and why it changes. |

| Rule | Standard | Greenfield |
|------|----------|------------|
| States | `current` and `proposed`. A screen that does not exist today has `data-new` on the figure and only `proposed`. | `proposed` only |

Show the state that is most important: the error, the empty state, the state with no
permission. Use the real text of the product and invented data that looks real. Use the same
text as the requirements.

A mock-up page of a one-pager opens in its start state. To show a different state in the
frame, put the state into the URL hash, as `#key=value`, with `&` between two keys:

```html
<iframe src="../../one-pagers/2026-11-02-notebook-export/ui/export-dialog.html#export=failed"
        title="The export dialog after page 112 failed" loading="lazy"></iframe>
```

The keys and the values are the `data-set` and `data-when` states of the mock-up page
(`ui.md` of the `feature-one-pager` skill).

## Walkthrough

One link for each PRD shows the flow from screen to screen:

```html
<a class="walkthrough" href="../../walkthroughs/2026-11-05-notebook-export/index.html">Walkthrough
  <span>Start an export, close the dialog, download from the notification.</span></a>
```

The `href` is a relative link to a page in the repo (a page of the `walkthrough` skill), or an
https URL. A walkthrough has real screenshots of the built feature, so the link stays empty
(`href=""`) until the feature is built. `check` needs the `a.walkthrough` element unless the
section has `p.no-ui`, and it needs an `href` with a value only from the status Shipped. A link
is permitted in each status.

## Prior art

Prior art is evidence from outside the product: a **competitor** that does the same job, or a
known **UX standard** (WCAG 2.2, WAI-ARIA Authoring Practices, the Nielsen Norman Group
heuristics, a platform guideline). The screens of your own product go into *Current state* and
the before states, not here.

```html
<h3 id="ui-prior">Prior art</h3>
<div class="priors">
  <article class="prior" data-kind="standard">
    <h3>Nielsen Norman Group: visibility of system status</h3>
    <p class="prior-where">Heuristic 1 of the 10 usability heuristics</p>
    <div class="prior-shot"><img src="screens/prior-progress.png" alt="A progress bar with a percentage."></div>
    <p>What it does for this job.</p>
    <p><b>Take:</b> what to copy.</p>
    <p><b>Avoid:</b> what not to copy, and why.</p>
    <p><a class="source" href="https://www.nngroup.com/articles/ten-usability-heuristics/">Source</a></p>
  </article>
</div>
```

| Piece | Rule |
|-------|------|
| `data-kind` | `competitor` or `standard` |
| `h3` | The product, or the standard with its rule |
| `p.prior-where` | Where in that product, or which part of the standard |
| `.prior-shot` | An example to look at: an `img` with alt text, or an `iframe` of a mock-up page in the repo |
| `a.source` | An http or https link to the documentation of the product, or to the standard |

Make the example a sketch of the pattern in neutral style. Do not copy the pixels, the logo or
the brand of a different product. Say only what the linked source supports.
