# 2026-12-22: admins add whole new needs (Project OS slice 2, BACKLOG 3.63)

Admin › Path could add milestones and Guide steps as data, but not needs. **+ Add a need** now saves a `need:added-…` row (the `path_rules` key pattern already allowed it, so no migration): a label, what is missing, an area, where to fix it, who can act (a capability, or anyone who can shape the project), "done when" and an optional "applies when", over the project's facts and brief answers. The brain shows it while it is not done (`lib/brain/needs.ts`), ranks and filters it like any need, and "Why this?" says it was read from the project's facts. A disc switch turns it off; a row that cannot be read is listed with Delete. A project whose facts could not be read gets no added need. An app version before this ignores the rows.

**Left (slice 2):** per-project changes with packs; a need that names things still needs a reader in code.

**Verified:** new tests (red first), `lib/brain`, `lib/os`, `components/admin` and admin tests (663 passed), typecheck, lint (0 errors); in Chromium against the local stack an admin added a need on Admin › Path, a project’s hub showed it, and it went away once a document was filed (no page errors).
