---
'@skillsaw/cli': minor
---

A new house style for all pages, with levels of detail. Each page has the same top: the kind, the title, a TL;DR sentence and the status, the owner and the date. A picture goes beside the TL;DR where one fits. Each section has an emoji tile, a one-line summary and a fold with the detail. Each fold has the same control, and a row opens from its title. A feature toolbar links the documents of the feature with their status. "On this page" on the right shows the sections, the sections that the reader read and the read progress. The top bar has one group of layout switches: density, align (left, center, right) and width (fixed, full bleed).

The one-pager is the hub and the living summary of the feature, with slices, a release stepper and no open decision. Seven PRD sections are now optional. The ADR shows its decision under the header. A walkthrough has a tab for each flow and a tour of one step at a time. The new `qa-steps` kind (`skillsaw qa-steps new|build|check`) and skill make the Q/A steps of a feature, with an optional Loom video.

Each kind index uses the page frame, with one row for each page. The knowledge base viewer shows "On this page" in its frames (`&onpage=1`), lists only pages in its tree, and keeps one Share button.
