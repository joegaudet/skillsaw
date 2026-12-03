# Interactive diagrams in PRD and ADR pages

A diagram is a Mermaid source in a `<figure class="uml">`, not an SVG. The runtime renders it.

## Markup contract

```html
<figure class="uml" id="fig-job-states" data-title="States of an export job" data-default="proposed">
  <script type="text/x-mermaid" data-state="current">…</script>
  <script type="text/x-mermaid" data-state="proposed">…</script>
  <script type="application/json" class="uml-details">
    {"Rendering": {"title": "Rendering", "summary": "Tooltip.", "body": "Panel.\n\nSecond paragraph.", "reqs": ["FR-1"], "paths": ["src/export/job.ts:57"]}}
  </script>
</figure>
```

| Piece | Rule |
|-------|------|
| `id`, `data-title` | Necessary. The id is unique and starts with `fig-`. |
| `script[type="text/x-mermaid"]` | One source or more. The runtime removes the indentation. Do not write `</script>` or `<!--` in a source. |
| `data-state` | `current` or `proposed`, only with two sources (a Current / Proposed toggle) |
| `data-default` | The state that shows first. Use `proposed` in *Proposed state*. |
| `data-new` | On the figure, in a standard PRD: all of the diagram is new, so it has only a `proposed` source. |
| `uml-details` | A JSON object with one entry for each element of the two states. Necessary: `title`, `summary` (tooltip), `body` (panel; `\n\n` starts a paragraph). Optional: `reqs`, `paths` (`path:line`), `why`. `check` verifies them. |

## Diff colours

A diagram that exists today and after the change has a `current` and a `proposed` source. In a
standard PRD, a diagram that marks changes needs a `current` source or `data-new`.

| Diagram | How to mark a change |
|---------|----------------------|
| `flowchart` | `:::added`, `:::changed` or `:::removed` on the node. The runtime adds the `classDef` lines. |
| `stateDiagram-v2` | `class X added` (or `changed`, `removed`) |
| `classDiagram`, `erDiagram` | Nothing: the runtime compares the two sources |
| `sequenceDiagram` | In notes only |

## Each element has an explanation

`check` fails when an element in the table below has no entry, in either state. An element that
does not change also gets one: what it does, and that the change does not touch it.

| Diagram | Keys |
|---------|------|
| `flowchart` / `graph` | Each node id (`B` in `B[Label]`) and each `subgraph` id |
| `sequenceDiagram` | Each participant or actor id or label, and each message by its position (`"1"`, `"2"`, … in source order) |
| `classDiagram` | Each class name |
| `stateDiagram-v2` | Each state name, with composite states (not `[*]`) |
| `erDiagram` | Each entity name |
| `gantt` | Each task name (the text before `:`) and each `section` name |
| Other types | Not enforced: a Mermaid id or the exact label |

In `#data-api` of a PRD, each new or changed ER entity and class has a `why`: why it must exist
or change. With two sources, `check` compares them. With one source (greenfield), each element
needs a `why` unless its entry has `"existing": true`. Each class shows its members and methods.

## Which diagram

Use a `flowchart` for use case (`([Actor])`, `((Use case))`), activity (`{?}`, `subgraph`
swimlanes) and package diagrams; `C4Component` or `flowchart` for components;
`architecture-beta` or `C4Deployment` for deployment; `gantt` or `timeline` for timing. In a
`requirementDiagram`, put `id` and `text` in quotes (`id: "FR-2"`). `check` accepts each type that the bundled Mermaid knows (journey, mind map, pie and others).
Good choices: a use-case flowchart in `#users`, a sequence diagram or flowchart in
`#current-state`, a context diagram in `#landscape`, a gantt chart or flowchart in `#rollout`.
