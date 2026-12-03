# Interactive diagrams in PRD and ADR pages

A diagram is a Mermaid source in a `<figure class="uml">`. The runtime of the page renders it
and adds the interactions. Write the Mermaid text. Do not paste an SVG.

## Markup contract

```html
<figure class="uml" id="fig-job-states" data-title="States of an export job" data-default="proposed">
  <script type="text/x-mermaid" data-state="current">
    stateDiagram-v2
      [*] --> Pending
      Pending --> Done
  </script>
  <script type="text/x-mermaid" data-state="proposed">
    stateDiagram-v2
      [*] --> Pending
      Pending --> Rendering
      Rendering --> Done
      class Rendering added
  </script>
  <script type="application/json" class="uml-details">
    {"Pending":   {"title": "Pending", "summary": "The row exists, no work yet.", "body": "No change."},
     "Done":      {"title": "Done", "summary": "The file is in the store.", "body": "No change.", "paths": ["src/export/job.ts:57"]},
     "Rendering": {"title": "Rendering", "summary": "Text of the tooltip.", "body": "Text of the panel.\n\nSecond paragraph.", "reqs": ["FR-1"]}}
  </script>
</figure>
```

| Piece | Rule |
|-------|------|
| `id` | Necessary, one time in the page, `fig-…`. |
| `data-title` | Necessary. The toolbar of the diagram shows it. |
| `script[type="text/x-mermaid"]` | One source or more. The runtime removes the indentation. |
| `data-state` | `current` or `proposed`. Do not use it for a diagram with one state. Two sources get a **Current / Proposed** toggle. |
| `data-default` | The state that shows first. Use `proposed` in the *Proposed state* section. |
| `data-new` | On the figure, in a standard PRD: all of the diagram is new, so it has only a `proposed` source and no `current` source to compare with. |
| `uml-details` | A JSON object with **one entry for each element**, for the two states together. The fields `title`, `summary` (tooltip) and `body` (panel; `\n\n` starts a paragraph) are necessary. Optional: `reqs` (requirement ids), `paths` (repo paths, `path:line`), `why` (see below). `check` verifies them. |

Do not write `</script>` or `<!--` in a source.

### Each element has an explanation

A reader can click each element. `check` fails when an element of a flowchart, sequence, class,
state, ER or gantt diagram has no entry, in one state or the other. An element that does not
change gets an explanation too: what it does, and that the change does not touch it.

| Diagram | Elements and their keys |
|---------|-------------------------|
| `flowchart` / `graph` | Each node id (`B` in `B[Label]`) and each `subgraph` id |
| `sequenceDiagram` | Each participant or actor id (`API` in `participant API as ExportHandler`; the label is permitted too), and each message by its position: `"1"`, `"2"`, … in source order |
| `classDiagram` | Each class name |
| `stateDiagram-v2` | Each state name, with composite states (not `[*]`) |
| `erDiagram` | Each entity name |
| `gantt` | Each task name (the text before the `:`) and each `section` name |
| All other types (C4, journey, timeline, …) | Not enforced. A key is a Mermaid id or the exact label that the reader sees. |

An element with no entry opens a panel that says "No explanation yet", and it has a red glow.
The legend gives the number of such elements. A page that the team commits has none.

### `why` in the data model and the class diagrams

In `#data-api` of a PRD, each ER entity and each class that is new or changed has a `why` field:
why it must exist or change. With a current source and a proposed source, `check` compares the
two. With one source (greenfield), each element needs a `why` unless its entry has
`"existing": true`. Each class shows its members and methods.

## What the reader gets

- **Pan and zoom.** Drag to pan. ⌘/Ctrl + scroll to zoom. The − / Fit / + buttons. The keys
  `+ - 0` and the arrow keys when the diagram has the focus.
- **Full screen.** Double-click the diagram, or use the ⛶ button. Esc goes back.
- **An explanation for each element.** Hover shows the title and the summary. A click opens a
  panel with the body, the requirement links and the code paths. Enter and Space open it too.
- **Current / Proposed toggle**, when a figure has the two sources.
- **Diff colours.** `added` (green), `changed` (amber), `removed` (red, dashed), with a legend.
  The runtime adds the `classDef` lines for flowchart and state diagrams. For an `erDiagram` or
  a `classDiagram` with the two sources, the runtime compares the sources: an element only in
  the proposed source is added, an element with different attributes or members is changed, and
  an element only in the current source shows as removed on the Current tab. In a standard PRD,
  a diagram that marks changes must have a `data-state="current"` source, or `data-new` on the
  figure when all of the diagram is new.
- **Sequence steps.** A `sequenceDiagram` with more than one message gets ⏮ ◀ ▶ All buttons. The
  panel shows the explanation of the current message.
- **Theme.** The colours come from the livery of the repo and follow the light or dark theme.

## UML type to Mermaid

| UML diagram | Use | Diff classes |
|-------------|-----|--------------|
| Use case | `flowchart` with `([Actor])` and `((Use case))` | yes |
| Activity | `flowchart` (decisions `{?}`, `subgraph` for swimlanes) | yes |
| Sequence | `sequenceDiagram` | notes only |
| Class | `classDiagram` | automatic, from the two sources |
| Package | `flowchart` with one `subgraph` for each package | yes |
| State machine | `stateDiagram-v2` | yes (`class X added`) |
| Component | `C4Component` or `flowchart` | flowchart only |
| Deployment | `architecture-beta` or `C4Deployment` | no |
| Timing | `gantt` (or `timeline` for large phases) | no |
| Data model (ER) | `erDiagram` | automatic, from the two sources |
| Requirement traceability | `requirementDiagram` | no |
| Journey, mind map, quadrant, xy chart, pie, sankey, kanban, git graph | as named | no |

`check` accepts each diagram type that the bundled Mermaid version knows.

## Examples

### Flowchart (activity, use case, component)

```
flowchart LR
  M([Member]) --> X((Export a notebook))
  X --> V{More than 80 pages?}
  V -- yes --> J[Export job]:::added
  V -- no --> S[Render in the request]
  subgraph API
    J
    S
  end
```

### Sequence

```
sequenceDiagram
  autonumber
  participant B as Browser
  participant API as ExportHandler
  B->>API: POST /exports
  activate API
  API-->>B: job id
  deactivate API
  alt job is ready
    B->>API: GET file
  else job failed
    B->>API: POST /exports
  end
  Note over B,API: Proposed: the browser polls the job
```

### Class

```
classDiagram
  class ExportJob {
    +int id
    +str state
    +start() None
  }
  class ExportFile {
    +str key
  }
  ExportJob "1" --> "1" ExportFile : file
```

### State machine

```
stateDiagram-v2
  [*] --> Queued
  Queued --> Rendering
  Rendering --> Paused: worker stops
  Paused --> Rendering: worker starts
  state Rendering {
    [*] --> Pages
    Pages --> Stored
  }
  class Paused added
```

### Entity relationship

```
erDiagram
  NOTEBOOK ||--o{ EXPORT_JOB : has
  EXPORT_JOB {
    int id PK
    int notebook_id FK
    string state
  }
```

### C4 component

```
C4Component
  title Export service
  Container_Boundary(api, "API") {
    Component(handler, "ExportHandler", "HTTP", "Makes export jobs")
    Component(worker, "ExportWorker", "Job", "Renders a notebook")
  }
  Rel(handler, worker, "puts a job on the queue for")
```

### Deployment (architecture)

```
architecture-beta
  group cloud(cloud)[Cloud]
  service api(server)[API] in cloud
  service db(database)[Database] in cloud
  service files(disk)[File store] in cloud
  api:R --> L:db
  api:B --> T:files
```

### Timing and rollout

```
gantt
  dateFormat YYYY-MM-DD
  section Backend
  Model and worker :a1, 2026-11-02, 5d
  Cleanup job      :after a1, 3d
  section Frontend
  Dialog behind a flag :2026-11-04, 6d
```

```
timeline
  title Rollout
  November : Backend : Staff only
  December : All teams
```

### Requirement traceability

Put `id` and `text` in quotes. `FR-2` with no quotes does not parse.

```
requirementDiagram
  requirement progress {
    id: "FR-2"
    text: "The member sees the progress"
    risk: medium
    verifymethod: test
  }
  element ExportDialog {
    type: component
  }
  ExportDialog - satisfies -> progress
```

### Journey

```
journey
  title Export of a notebook
  section Today
    Start the export: 4: Member
    The request stops: 1: Member
  section Proposed
    See the progress: 5: Member
```
