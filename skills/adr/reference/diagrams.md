# Diagrams in an ADR

A diagram is a Mermaid source in a `<figure class="uml">`. The runtime of the page renders it,
and a reader can click each element. Write the Mermaid text. Do not paste an SVG.

```html
<figure class="uml" id="fig-queue" data-title="Where an export job runs">
  <script type="text/x-mermaid">
    flowchart LR
      API[Export API] --> Queue[Job queue]
      Queue --> Worker[Render worker]
  </script>
  <script type="application/json" class="uml-details">
    {"API":    {"title": "Export API", "summary": "Makes the job.", "body": "It returns the job id.", "paths": ["src/export/api.ts:12"]},
     "Queue":  {"title": "Job queue", "summary": "Holds the job.", "body": "The queue of today."},
     "Worker": {"title": "Render worker", "summary": "Renders the file.", "body": "One job for each file."}}
  </script>
</figure>
```

| Piece | Rule |
|-------|------|
| `id`, `data-title` | Necessary. The id is in the page one time, `fig-…`. |
| `script[type="text/x-mermaid"]` | The Mermaid source. One source is usual in an ADR. Do not write `</script>` or `<!--` in it. |
| `data-state` | Optional. Two sources, `current` and `proposed`, get a **Current / Proposed** toggle. A source that marks elements `:::added`, `:::changed` or `:::removed` needs a `current` source to compare with, or `data-new` on the figure when all of the diagram is new. |
| `uml-details` | A JSON object with one entry for each element. The fields `title`, `summary` (tooltip) and `body` (panel; `\n\n` starts a paragraph) are necessary. `paths` is optional: repo paths as `path:line`, which `check` verifies. |

## The key of each element

| Diagram | Elements and their keys |
|---------|-------------------------|
| `flowchart` / `graph` | Each node id (`B` in `B[Label]`) and each `subgraph` id |
| `sequenceDiagram` | Each participant or actor id, and each message by its position: `"1"`, `"2"`, … in source order |
| `classDiagram` | Each class name |
| `stateDiagram-v2` | Each state name (not `[*]`) |
| `erDiagram` | Each entity name |
| `gantt` | Each task name and each `section` name |

`check` fails when an element of these diagram types has no entry.

## `reqs` in an ADR

An ADR has no requirements of its own. The `reqs` field of an entry is permitted only in this
case:

- The ADR links a PRD in `dd[data-meta="prd"]` (`adr new --prd`), and
- each id in `reqs` is a requirement id of that PRD (`FR-n` or `NFR-n`).

The panel of the element then links the requirement in the PRD. In an ADR with no PRD, do not
write `reqs`: `adr check` fails on each id. Name the driver (`D-n`) in the `body` text as an
alternative.

`check` cannot tell that the Mermaid syntax is correct. Open the page in a browser if you can:
a diagram with an error shows a red box.
