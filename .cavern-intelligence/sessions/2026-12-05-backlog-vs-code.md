# 2026-12-05: the rest of the backlog, compared with the code

Follow-up to `2026-12-05-alignment-audit.md`. Three read-only agents compared every backlog item not yet checked (3.35–3.54, 3.1 and 3.13–3.34, 3.39, 3.40, 3.55, 3.59–3.62, and all of section 4 bar 4.6 and 4.15) with the code; the lead re-checked the claims that changed the text. Nothing was run: "exists in the tree" is not "passes".

**Result: no item says built what the code lacks.** The backlog is mostly right; the stale claims were few and are fixed in this PR: 3.36 (`/community`, `/today` and `/hub` are redirect stubs since #655), 4.1 (Previous track is built), 3.39 (status: mostly resolved, M6 open), 4.13 (`forgetKept` exists, no UI calls it), 3.60 (the hub's task and milestone deletes still say "cannot be undone").

**Checked and confirmed still open (so not stale):** 3.55's small items (permit key without `day_number`, `baseContent` never advanced, back-link modifier clicks at `EcosystemTaskbar.tsx:740` and `MobileTabBar.tsx:270`, no `release_after`, silent `localStorage` writes; the co-writing save now retries 3 times but shows no toast); 3.62 (`lib/supabase/today.ts` pages every issued call sheet per owned project); 3.51 (casting notes, auditions and history are creator-only in RLS; `schedule_versions` insert and delete need `can_shape_project`, not `schedule.write`; no self-tape tool; no numbered editor package); 3.52 (`project_progress` counts every `post_items` row, not only keyed ones; the demo seeds post items without `step_key`); 3.53 (reading-hours timing, a digest, email, the one-step-from-done notice); 3.43, 3.45 (logo upload), 3.47 and 3.41 (phone specs), 3.35 (`.stampSky` `#ff7a4d`, toasts outside the theme scan), 3.37 (no sweep of `qa.*@journey.test` accounts), 3.49 (no script prints the Reveal Gate status), 3.21 (`breakdown_memory()` unused by `suite-priors.ts`), 3.33 (only the two-browser check), 3.61 (a product call; no scene-to-scene table), and in section 4: 4.2, 4.3, 4.4, 4.7 macros, 4.8 voice samples, wardrobe and per-direction relationships, 4.9 Celtx/Movie Magic/ePub, 4.10 Movie Magic and Gorilla export, 4.11 map view, 4.14.

**Found, not fixed here (small):**
- `lib/roles/toolkit.ts:93` says the Actor role has "no lines-learning or self-tape tool". Learn my lines exists on `app/(suite)/call/[id]/page.tsx`, so only self-tape is missing. A code string, so it rides a PR with its test.
- 4.10: a member with only `schedule.write` cannot save or restore schedule versions (shapers can).
- 3.38 point 5 says the parser's dead `places` field is gone; the parser reads `placeKeys` again.
- 3.18: `scenes.shoot_day_id` exists and `lib/film/days.ts` reads it, but `lib/supabase/today.ts` still reads the integer `shoot_day`; migration `20261129000600_shoot_day_number_freeze.sql` may be the owner's day-renumbering decision (STATE still lists it as waiting). Confirm before editing either.
- 4.8's "warnings in the editor's Stats panel" show in the character bible and Studio insights, not in Stats.
- 3.14's migration `20261129000100` is applied (production lists it as `report_portfolio_media`); an agent thought it was not.
- The Perch CourtListener value in `.perch/mcp.json` is a placeholder now, but git history keeps the old one: rotation is owner-only.

**Not checked:** the SQL bodies of most migrations, `plans/` as documents, UI behaviour, and most of 3.28 (retired flags). Owner-only or external items (SMTP and domain, Apple Developer, a real iPhone, a lawyer, Spotify Premium, the Discord bot, a translation or voice service, the licence) have no code to compare.

**Verified:** `npm run sync-intel`, `node scripts/check-state-facts.mjs`; docs only, nothing to look at in a browser.
