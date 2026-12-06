# 2026-12-06 — every table write works offline (4.13)

Owner (2026-12-06): offline queued writes "global for everything".

- **Where:** the one Supabase client (`lib/supabase/client.ts`) gets a `global.fetch` (`createQueuedFetch`, `lib/offline/write-queue.ts`). While `navigator.onLine` is false, a POST/PATCH/PUT/DELETE to `/rest/v1/<table>` is stored (`localStorage`, per account, capped at ~2.5 MB) and answered as the server would have (201/204, or the row when the caller asked for it; an insert that wants its row back gets a client-made `id`, so the answer carries the real id and a resend cannot duplicate it). `write-sync.ts` sends the queue in order on `online`, at page open and every 30 s while it is non-empty, with the account's fresh token.
- **Conflicts (design calls):** last write wins, as online. A change the server refuses when sent (RLS, a rule, a gone row for an insert) is dropped, kept in `mc:writes-refused:<user>`, and told in a toast naming the table and the reason; a 23505 duplicate counts as already sent; 401 stops the flush and keeps the rest.
- **Not queued, on purpose:** reads (the live cache covers them), RPC (the answer cannot be invented), uploads and Capture (own queues), auth, realtime, and a failure while the browser believes it is online (the request may have arrived; resending could write twice). On set keeps its own queue, which runs first while offline.
- **Island:** "N changes saved on this device" offline, "N changes waiting to send" + Send now online (`writeActivity`, `useWriteActivity` in `ActivityBridges`).
- **Verified:** vitest, full suite (4831 pass) including new `write-queue.test.ts` and `writeActivity.test.ts`; typecheck; eslint. **Not verified:** a real offline write and reconnect in a browser (needs the local stack; the cloud container cannot run it); PostgREST's exact behaviour for upserts with `on_conflict` replayed later.
- **Left:** see BACKLOG 4.13 (a browser spec, a refused-changes screen, RPC saves, zero-row PATCH/DELETE).
- The write queue sits in the root client bundle (about 1 kB gzipped on every page); `/projects/[id]` was within 1 kB of its budget, so its budget went 522 → 530 kB (`performance-budget.json`).
