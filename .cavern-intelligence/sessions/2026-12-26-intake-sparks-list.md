# 2026-12-26: the Sparks list's routes (BACKLOG 3.88 slice 4, P4b, the API half)

The routes the Sparks panel will call, on top of the Sparks gate (`20261227010000`). No screen yet: the panel needs a
browser look against the local stack, which this container cannot start.

- `GET /api/v1/projects/{pid}/intake?view=sparks`: leaves out `capture` rows and `paste` rows made before
  `intake_gate.legacy_before`, in the query, so paging stays exact (the view's rules and the cursor are one PostgREST logic
  tree). `state=kept` there means kept as read: stored kept, or promoted with its thing gone. `view=all` (the default) is
  unchanged. Every item now carries `effective_state` and `was_promoted` (`lib/intake/visible.ts`).
- `PATCH /api/v1/projects/{pid}/intake/{id}` with `{ state: 'kept' | 'dismissed' }`: the same state writes nothing; a
  spark whose thing is still in the project answers `400 promoted`; promotion is refused here (`bad_state`). Scope
  `intake.write`, meter one call and one write.
- `lib/api/table-scopes.ts` gains `intake_gate` (`intake.read`, any project), so an agent holding `intake.read` can use the Sparks view once the per-table agent layer lands (#1719's note).
- `tests/integration/api-intake-sparks.test.ts` (11 cases) and `lib/api/schemas.test.ts` additions.

**Verified:** `npx tsc --noEmit`, eslint on the changed files, `npx vitest run lib/api` (28 pass). The integration file runs
in CI's `database` job. **Left for P4b:** `SparksPanel`, the Overview paste, the palette command and `e2e/intake-spark.spec.ts`,
which need the local stack and a browser look; the request-id forwarding to the database (pack Σ14) goes with P5, whose event
test pins it.
