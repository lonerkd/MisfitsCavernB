# 2026-12-20: `/studio/<section>/<tool>` path addresses (3.75 item 3b)

**What:** `lib/os/studio-paths.ts` names every Studio tool by a path segment (the part of its key after the last colon) and resolves `/studio/<section>` (the section's home) and `/studio/<section>/<tool>` to the query address. `app/(suite)/studio/[section]/[[...tool]]/page.tsx` rewrites a path address to `/studio?tab=…&view=…&section=…` at the URL boundary and keeps every other parameter (project, script). An unknown section or tool lands on `/studio`. `proxy.ts` already gates the `/studio` prefix, so a signed-out visit goes to `/auth` first.

**Not changed, on purpose:** the suite still emits and reads the query address (`StudioContext`, split panes, the auth redirect, the Spotify callback and about 50 files of links and specs), so nothing else moved. Emitting path links from the rail is the next step, once each of those readers takes a path.

Tests: `lib/os/studio-paths.test.ts` (every tool of every section round-trips; slugs are unique inside a section; unknown paths refused).
