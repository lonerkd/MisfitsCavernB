# 2026-12-24: the crew's call page shows the project's logo and prints readably (BACKLOG 3.45)

- `/call/[id]` shows `projects.logo_url` above the day, on screen and in print (`getCallSheetView` reads it).
- Found while looking at the print view: on a dark theme the page printed pale ink on white (date, call time, labels, roles unreadable). Print now swaps in dark inks (`call.module.css`).

**Seen once:** one local run of `call-sheets.spec.ts`, started as the server booted, did not find "Issued v1" after issuing; the runs before and after passed.

**Verified:** see the PR's Verified line.
