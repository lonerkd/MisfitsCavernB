# 2026-12-06 — three RPC saves may wait offline

`QUEUEABLE_RPCS` in `lib/offline/write-queue.ts` lists the RPCs that may wait offline (`set_arc_positions`, `set_paper_edit`, `mark_lounge_read`): each returns nothing a caller reads, so they are answered with no content when queued. Every other RPC still fails offline; add a name only after checking its callers ignore the answer. Refused ones show in Settings › Offline changes by function name. Verified: vitest (`lib/offline`, `components/settings`, `lib/island`), typecheck, eslint. Not verified: a browser round trip.
