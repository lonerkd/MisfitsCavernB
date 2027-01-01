# 2027-01-01 — guidance links open on the part of the page they name (3.57)

Owner (2026-12-28): a direct link to casting landed above a 77-character list. #1937 gives the Casting Board the `#casting-board` anchor and a capped list; the brief's "Cast" move used it, nothing else did.

`placeHref` (`lib/os/progress.ts`) now appends the anchor from `VIEW_ANCHORS` (today `cast` → `casting-board`). Next press, the guide's "Cast your roles" step, the milestones, the brain's lines, the project's cavern and the Path steps all build their link through it, so one table entry moves them all; a future long view adds one line.

Left: other views with a long list above their working part (characters, scenes per character, stat lines) get an entry once each has an anchor of its own; the links for the Studio's short paths (`/studio/<section>/<tool>`) are the backlog thread's.
