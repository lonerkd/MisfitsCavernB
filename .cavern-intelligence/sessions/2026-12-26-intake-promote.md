# 2026-12-26: promote and provenance, the routes (BACKLOG 3.88 slice 5, the API half)

Build pack 4-6, gate 2. The pure parts (tiers, the spark kind, the walk) came in #1683; this adds what talks to the
database. No migration: the spark kind passes `project_items`' kind check, and RLS already lets anyone who can open the
project add an item or a Library row of their own.

- `POST /api/v1/projects/{pid}/intake/{id}/promote` (`lib/api/handlers/promote.ts`): one of my kept items becomes a
  project item of the `spark` kind, a Library link or a Library note, then the kept item is marked promoted with the
  thing it became. People only: `requireScope` refuses an agent with `people_only` whatever it holds (`PERSON_ONLY` in
  `lib/api/scopes.ts`). A second press finds what the first made (by intake key, by the cleaned address, or by the note's
  text, each the caller's own) and writes nothing new, so a promote whose mark failed is finished by pressing again.
  `truncated` says when the project's copy keeps only the first part (4,000 characters for a spark, 5,000 for a note).
- `GET /api/v1/projects/{pid}/provenance/{eid}` (`lib/api/handlers/provenance.ts`): `walkProvenance` with loaders that
  read as the person; nodes pass `readableEntities`, which also reads a Library row's own kind for its tier;
  `kept_from` is only ever the reader's own kept item.
- `lib/studio/library-rows.ts`: the Library link and note rows, now used by the Library's own add buttons too.
- `readableEntities` (in `lib/api/handlers/entities.ts`) checks the row behind media, documents, margin notes, brand rules
  and ad references directly. Ad references were not checked before, so `GET …/entities` showed an ad reference's label
  to plain crew, whom the table's own policy keeps out; it no longer does.
- Every API request now sends its `X-Request-Id` to the database as `x-cavern-request` (`routeSession`'s `requestId`),
  so the event log's `request_id` names the request behind a change.

**Verified:** `npx tsc --noEmit` and lint clean; `npx vitest run lib/api lib/studio lib/core` passes, including the new
`library-rows`, `promote` and `schemas` cases. The two integration files (`api-intake-promote.test.ts`, 18 cases, and
`api-provenance.test.ts`, 10 cases) run in CI's `database` job; the local stack cannot start in this container.
Not built: `SparksPanel`'s Promote menu, `ProvenancePanel` and the e2e spec, which need a browser look.
