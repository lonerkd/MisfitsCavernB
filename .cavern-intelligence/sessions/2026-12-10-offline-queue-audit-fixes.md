# 2026-12-10 — offline write queue: audit fixes

The Dec 5–9 stretch merged with Copilot's quota exhausted, so the owner asked for a flaw audit of #994–#1072.
The riskiest surface was #1034's offline write queue. This PR fixes its data-loss and false-answer flaws:

- `judge` treated a 408/429/5xx as "refused" and dropped the queued write for good. A server that did not really
  answer now stops the flush and keeps the queue, like a dropped connection. (The old test codified
  `judge(500) → refused`; it now asserts the write is kept.)
- `mark_lounge_read` left `QUEUEABLE_RPCS`: replayed after reconnect it marked messages read that arrived while
  offline and were never seen.
- `makeEntry` invented an `id` for any insert wanting rows back, including composite-key upserts selecting named
  columns without `id` (`crew_capability_overrides` selecting `capability`): the send then failed on an unknown
  column after the screen showed success. The id is only invented when the row plainly has one.
- `queuedResponse` answered a delete with `[]` (callers read that as "nothing changed" and reported a failure for
  a delete that was queued and would happen), an update without its `id`, and an insert without `created_at` —
  callers file by id and sort by `created_at`, so both broke the list the row landed in. All three are now filled
  from what is known on the device.

Also in this PR: STATE item 2 records migration `20261207000500` applied (production, then staging, drift run
48483341911 green on `8a90932`).

Verified by CI on this head (typecheck, lint, unit tests incl. the new queue cases, build, budget); the authoring
machine has no local stack, so no browser pass — the change is queue logic with unit coverage, no visible surface.
Audit findings not fixed here (stale-replay ordering, multi-tab queue races, cache-key collision, sign-out copies,
tape-request name keying, gate-regex hole, budget ratchet) are in the audit report to the owner; they want
backlog entries from a session that can run `sync-intel`.
