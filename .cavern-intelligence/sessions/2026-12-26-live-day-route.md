# Session - 2026-12-26: the director's live day page (BACKLOG 3.51, slice 19)

`/direct/[projectId]`: one calm, read-only phone page for a shoot day, built on `liveDay` (#1669): the day's state in a sentence, pace, the scene now with its shots planned and covered, what is left. `getLiveDayData` (`lib/supabase/today.ts`) reads today's dated call sheet (else names the next), its clock stamps, the scenes, shots and the supervisor's takes through the person's own access, so an outsider gets the "no dated shoot day" line and nothing of the production. `/direct` is gated in `proxy.ts`; the day-at-a-glance card links to it on the day itself. No migration.

**Verified:** typecheck, lint, `npm run build`, and on a production build against the local stack `e2e/live-day.spec.ts` (owner on a 390 px phone, no horizontal scroll, looked at the screenshot; outsider sees nothing) and `e2e/director-day.spec.ts`. Left: a link from On set, the pages layout's print, the mobile audit route.
