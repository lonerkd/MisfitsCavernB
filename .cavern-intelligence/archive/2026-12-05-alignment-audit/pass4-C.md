# Pass 4-C audit: 4.1-4.5, 4.7-4.14, 3.23-3.28 (read-only, checkout /tmp/wt-audit @ 6136f95f)

Note: "exists in the tree" is not "passes"; nothing was run. Items 4.6 and 4.15 skipped as instructed.

## 4.1 The island: live activities
- STALE-DONE: "Left (S each): a cancel button, and a retry when the network drops mid-upload" (uploads). Cancel exists: `lib/island/uploads.ts` (`cancelUploads`, `setCancel`), `lib/island/uploadActivity.ts:37` (control id 'cancel'), wired in `lib/studio/api.ts:279,1207`. A single automatic retry exists in `lib/supabase/uploadProgress.ts:32-47` (`attempt`), but no user-visible retry. Replacement wording: "Uploads on the island have a Cancel button (built); left (S): a visible Retry when the network drops mid-upload (today one silent automatic retry, `uploadProgress.ts`)."
- STALE-DONE: music "Left: previous track, album art ...". Previous is built: `lib/island/musicActivity.ts:38` (`{ id: 'prev', label: 'Previous' }`). Album art: not in `musicActivity.ts` (no image field) so CONFIRMED-OPEN. Replacement: "Music on the island has Pause/Play, Previous and Next (built). Left: album art, and a check against a real Spotify Premium account (unit-tested only)."
- STALE-DONE (partial): "the island showing the pending undo (the O slot)". `components/shell/EcosystemTaskbar.tsx:415-416` reads `peekUndo(scopeOf(pathname))?.label` ("What O would take back here"). Drop it from "left". Not browser-pressed (the text itself says "not yet pressed in a browser" for the 2026-11-07 slots; not checked).
- CONFIRMED-OPEN: "redo outside text boxes". `lib/os/chords.ts:25-26` redo is labelled "Redo, in a text box"; `lib/os/undo.ts` has no redo (grep "redo" in lib/os/*.ts non-test: chords only).
- CONFIRMED-OPEN: "the same line [on-set day clock] as a held activity with a Wrap button". `lib/island/onset.ts`/`useOnSet.ts` only build the line, consumed by `EcosystemTaskbar.tsx:428`, `MobileTabBar.tsx:254`; no Wrap control (grep "Wrap" in lib/island, components/island).
- BUILT (file check only): recording "built 2026-12-05": `lib/pocket/recorder.ts`, `e2e/island-recording.spec.ts` exist. Call activity: `lib/island/callActivity.ts`, `e2e/voice-two-people.spec.ts` exist. Upload: `e2e/island-upload.spec.ts`. Music: `musicActivity.ts`, `useMusicActivity.ts`.
- CONFIRMED-OPEN: "every other page and Studio view registering its own slotted actions". `grep` for island-registration hooks outside the shell found only settings page, MobileTabBar, EcosystemTaskbar, GlobalAudioWidget, NotificationBell. Not exhaustively checked per page.
- `island_v2` flag still present (`lib/flags.ts:21`), consistent with "graduating the flag" open. Slots Create..Live exist in `lib/island/slots.ts`.
- OWNER-ONLY: Spotify Premium check; real narrow window / small tablet try of `island_v2`.
- NOT CHECKED: the recorder claims ("a full reload still ends a recording"), the other 5 island-coverage statements (6 stages, 2 zones, 14 route areas) since `island-coverage.md` is generated; the Lounge Live slot.

## 4.2 Discord
- BUILT-OK: Discord sign-in (`app/(suite)/auth/page.tsx`), webhook posting (`app/api/discord/notify/route.ts`, `test/route.ts`, `lib/supabase/discord.ts`). Also an invite link helper `lib/community/discord.ts` (not mentioned in the item).
- CONFIRMED-OPEN: guilds scope/server stats, presence on profiles, roles mapping, rich embeds, announcements bot, the mirror / project API. Greps for `guilds`, `embed` in `lib`, `app/api/discord` found nothing. Mirror and bot are owner product calls (OWNER-ONLY/EXTERNAL: hosted bot, cost).

## 4.3 Translation and localisation
- BUILT-OK: "SRT/VTT from a screenplay's dialogue built 2026-11-29": `lib/scriptos/subtitles.ts` (`toSrt`, `toVtt`), used in `components/editor/useScriptFiles.ts:132`, formats listed in `lib/scriptos/export.ts:13`.
- CONFIRMED-OPEN: translation, glossary, memory, i18n. No `next-intl`/i18n in `package.json`; no `lib/i18n*`; greps for translation/locale/glossary in lib/components/app hit only unrelated UI text. Translation service = EXTERNAL/OWNER cost.
- NOT CHECKED: "table-read timings" and "bilingual subtitles" left items (assumed open; `subtitles.ts` has no bilingual path seen).

## 4.4 Learning
- BUILT-OK: `lib/guides`, `components/guides/GuidePanel.tsx`; `lib/writing` exists.
- CONFIRMED-OPEN: the whole "To add" list; greps for daily prompt, certificate, mentor matching (only a relationship dropdown "mentor" in `components/characters/RelationshipMap.tsx`), courses found nothing. Mostly content: OWNER-ONLY decision on who makes it.

## 4.5 Mood boards
- BUILT-OK (file check): `components/boards/BoardSlideshow.tsx`, `lib/studio/board-search.ts`, `lib/studio/board-slides.ts`, `app/(public)/b/[token]/` (with `board.module.css`); `lib/references/films.ts` not verified individually (api route not checked).
- NOT CHECKED: migrations `20261127000500/510/520` names (listed in STATE as applied), `tests/integration/mood-board-access-pins.test.ts`, `e2e/board-pins-access.spec.ts`, pins print, `opengraph-image.tsx`. Pin dragging "built 2026-12-05" not checked.
- CONFIRMED-OPEN (not grepped in depth): Google Images import, AI suggestions (EXTERNAL), per-person board grants, crew-only pin flag, expiry computed from browser clock, TMDB stills (OWNER licence call).
- NOT CHECKED: items (3) and (4) of the 2026-11-28 review list.

## 4.7 Editor navigation and power editing
- BUILT-OK (files exist): `lib/scriptos/multicursor.ts` + `components/editor/MultiCaretLayer.tsx` + `e2e/editor-multicursor.spec.ts`; `lib/scriptos/snippets.ts` + `components/editor/StashTrigger.tsx` + migration `supabase/migrations/20261205000300_stash_triggers.sql` + `e2e/editor-snippets.spec.ts`. Command history claim not checked.
- CONFIRMED-OPEN: "macros" (grep "macro" in lib/scriptos, components/editor: only corpus macroF1). Phone tool-strip Tab does not expand snippets (`components/editor/PhoneToolStrip.tsx` has no snippet reference). Percent/page/character filters in compare: not checked (filters All/Dialogue/Action/Headings exist per 4.12).
- NOT CHECKED: "Compare button overlaps Revisions at 1400 px" (visual, OWNER/browser).

## 4.8 Characters
- STALE-DONE: "the warnings in the editor's Stats panel". `components/editor/CharacterWarnings.tsx` is rendered in `components/editor/CharacterBibleModal.tsx:121` and `components/studio/CharacterInsights.tsx:17`; the built text already says "per-card warnings" and 2026-11-22 "consistency warnings ... Studio". Whether the editor's Stats panel (as opposed to the bible modal) hosts it: not found, so call this UNCLEAR rather than done. Not pasting a replacement.
- BUILT-OK: `set_arc_positions` exists (`lib/characters/arcs.ts:72-75`, `lib/supabase/database.types.ts:7114`); `components/characters/CharacterCardDetail.tsx`, `RelationshipMap.tsx` exist. Read-only for non-shapers claim not checked.
- CONFIRMED-OPEN: voice samples (no "voice" sample feature in `components/characters` besides the `voice` text field), wardrobe from breakdown (no link found in characters code), relationship kinds per direction (RelationshipMap offers a single kind list), project-shared dismissal (dismissals device-local per `character-checks.ts` comment), phone pass.

## 4.9 Script formats
- BUILT-OK (files): `lib/scriptos/highland.ts` + `e2e/editor-highland-import.spec.ts`; `lib/scriptos/scene-numbers.ts` + `e2e/scene-numbers-lock.spec.ts`; RTF and webpage formats in `lib/scriptos/export.ts:13`; `lib/scriptos/fdx-export.ts`, `fdx-roundtrip.test.ts`.
- CONFIRMED-OPEN: Movie Magic Screenwriter / Celtx import (grep "celtx" none in lib), ePub (none), `<ScriptNote>` (grep none), intercut/montage formatting (only a transition name `INTERCUT WITH:` in `components/editor/editorPageParts.tsx:81`), "OMITTED" (none), text scene-number column in `scenes` (no such migration found: scenes still integer per item).
- OWNER-ONLY/EXTERNAL: open exported FDX in Final Draft; a real Highland file; Word-processor check of RTF.

## 4.10 Breakdown and scheduling
- STALE-DONE (mostly): "let a crew member holding `schedule.write` save and restore (the UI keys on the owner)". `lib/studio/schedule-versions.ts:107-110` `canWriteVersions(isOwner, shapes, visibility)` = owner or (can-shape and not private), used at `components/studio/production/StripboardView.tsx:58`; the doc comment says "Holding `schedule.write` alone only lets a person read them". So shapers can save/restore, but a `schedule.write`-only crew member cannot. Replacement: "Schedule versions can be saved and restored by the owner and by people who can shape the project when it is not private (`canWriteVersions`); a crew member holding only `schedule.write` still cannot (a product call)."
- CONFIRMED-OPEN: "compare two versions with each other" (`components/studio/production/ScheduleVersions.tsx` compares one version with the live board only: "compared with the live schedule"); "a label per restore in the activity feed" (grep activity in `schedule-versions-api.ts` none).
- BUILT-OK (files): `lib/breakdown/notice.ts`, `e2e/breakdown-noticed.spec.ts`, `e2e/breakdown-categories-phone.spec.ts`, `ScheduleVersions.tsx`.
- CONFIRMED-OPEN: export to Movie Magic Scheduling and Gorilla (only FDX scene-number properties in `lib/scriptos/fdx-export.ts`; no Gorilla). Roles toolkit text at `lib/roles/toolkit.ts:46` agrees nothing reads Movie Magic files.
- OWNER-ONLY: places service / SMS provider; by-eye browser looks.
- NOT CHECKED: one-liner and element/location reports (`lib/studio/breakdown-*` print files not opened).

## 4.11 World building and locations
- BUILT-OK (files): `lib/world/world.ts`, `lib/world/print.ts`, `components/studio/WorldInsights.tsx` not opened but `lib/world/print.test.ts` present.
- CONFIRMED-OPEN: map view (only outbound Google Maps links in `components/studio/production/PlacePicker.tsx`, `TransportView.tsx`, `call/[id]/page.tsx`; no embedded map), time period / technology level / magic system / currency-language notes as fields (no such fields; `lib/world` only has a rule list and lore), shareable world database.
- UNCLEAR: "weather and season" — `components/studio/production/WeatherView.tsx` shows weather by location coordinates (a production-weather tool, not a world-building field); I treat the world-building item as open but the wording should be narrowed.
- OWNER-ONLY: by-eye Locations screen pass.

## 4.12 Comparing versions
- BUILT-OK (files): `components/editor/ScriptBranches.tsx`, `lib/scriptos/merge.ts`, `e2e/script-branches.spec.ts`, `components/editor/ReviewChanges.tsx`, `e2e/compare-versions.spec.ts`. Migration `20261205000100` not name-checked.
- CONFIRMED-OPEN: "a version history of its own": `script_versions` is created in `supabase/migrations/20260926000000_baseline.sql:457` and DROPPED in `20260926030000_privacy_and_integrity.sql:293`; no `script_versions` in `lib/` (grep). Matches the item ("dropped"), though the item's "exists and nothing writes it" is inconsistent with the drop: BUILT-MISSING-ish wording. Suggested fix: "`script_versions` was dropped (20260926030000); a history needs a new table and migration (M)."
- NOT CHECKED: branch Undo/`branch_base` claim (grep `branch_base` in components/editor returned nothing; the editor may use another path), compare against a file, line-level move, the "Seen 2026-12-05" flake (needs a browser).

## 4.13 Offline and installable
- BUILT-OK (files): `lib/offline/keep.ts`, `kept-record.ts`, `components/projects/KeepOffline.tsx` (mounted `app/(suite)/projects/[id]/page.tsx:181`), `e2e/keep-offline.spec.ts`.
- CONFIRMED-OPEN: "a way to remove a kept copy": `forgetKept` exists in `lib/offline/keep.ts:26` but is used only by `keep.test.ts` (grep forgetKept across repo): no UI calls it (KeepOffline has no Remove/Forget text). Replacement: "`forgetKept` exists (`lib/offline/keep.ts`) but no button calls it; add Remove to Keep offline (S)."
- CONFIRMED-OPEN: chunk healer reloads while offline: `lib/errors/chunkReload.ts` has no `navigator.onLine` check (grep). On-set snapshot keyed by project only: `lib/studio/onset-offline.ts:108-109` keys are `mc:onset-queue:<projectId>` and `mc:onset-day:<projectId>` (no account). Per-document sync status in lists, line-by-line conflict view, bandwidth-aware sync: not checked in code, assumed open.
- NOT CHECKED: kept pages go stale after a deploy; Studio views other than On set offline.

## 4.14 Table read with AI voices
- BUILT-OK: browser voices via `lib/scriptos/tableRead.ts` (speechSynthesis), `components/editor/useTableRead.ts`.
- CONFIRMED-OPEN: all "To add" (voice service, MP3/WAV export, bookmarks/loops, compare reads, scoring): grep for mp3/wav in `components/editor`, `lib/scriptos` found nothing. EXTERNAL: voice service cost/rights.

## 3.24 Voice rooms beyond eight (RETIRED)
- BUILT-OK (files): `e2e/voice-full-room.spec.ts`, `e2e/voice-two-people.spec.ts`; `lib/webrtc/serverClock.ts` not name-checked (`/api/time` not checked). Retired by owner decision: nothing to do. Suggest the entry could be shortened to the decision line; no code claim contradicted.

## 3.23 Owner's workflow
- CONFIRMED-OPEN: "`updateCrewMemberRole` has the same callback but no UI caller yet": `lib/supabase/crew-management.ts:129` is defined and grep over `app`, `components`, `lib` (non-test) finds no other caller. Still true.
- BUILT-OK (partial): View as lives in `components/projects/ViewAs.tsx`, `lib/os/viewAs.ts` (test exists), used in studio, call, projects pages, `components/lounge/useLounge.ts`.
- CONFIRMED-OPEN: platform-wide broadcast (needs email, 3.15; no sender in code), `/admin` stats beside owner dashboard, persona spec for the dashboard reads (no persona test found by name in `tests/integration`; not exhaustively checked).
- NOT CHECKED: "Over budget" / unacknowledged call sheet rows on Today (`lib/supabase/today.ts`).

## 3.28 Lounge overhaul and hub
- NOT CHECKED in depth. File checks: `app/(suite)/admin/hub/page.tsx` exists, `components/community/HubFeed.tsx`, `components/lounge/LoungeEmpty.tsx` and `ChannelRail.tsx` with the "Learn / What's new" link (matches L5). Per-channel mute and pin: grep in `components/lounge`, `lib/supabase/channels.ts` found no mute/pin channel preference, so "no data yet" stands (CONFIRMED-OPEN). Case-study media, support screenshot attachment, flags retired (`lib/flags.ts` has island_v2 only among those checked): flags `hub_status` etc. not grepped, so UNCLEAR.

## 3.25 Story interview
- BUILT-OK (files): `lib/story/interview.ts`, `interview.test.ts`, `first-run.ts` (the "offered above an empty script" claim), `useStoryChoice.ts` (one stored structure choice), `tests/integration/story-interviews.test.ts` and `e2e/story-interview.spec.ts` not name-checked here.
- CONFIRMED-OPEN: contributors answering (owner-only write policy is a decision), beat carried in the film graph: not verified in schema.

## 3.26 Story-structure templates
- STALE-DONE (consistent): "applying a template from the outline view" is built: `components/editor/EditorCenterViews.tsx:239` "Add beats as scenes" button (`onApplyStructure(templateSkeleton(...))`), `lib/story/structures.ts` exists. Already recorded as built in the item.
- CONFIRMED-OPEN: branching structures for games (grep "branching|interactive" in `lib/story/structures.ts`: none). Reload survival: browser check, not done.

## 3.27 Open core: license and free/paid boundary
- CONFIRMED-OPEN (a): `LICENSE` is "Copyright (c) 2026 The Cavern. All rights reserved." proprietary; the license decision is OWNER-ONLY / lawyer.
- CONFIRMED-OPEN (b): no entitlements layer: grep for entitlement / plan_limit in `lib` and `supabase/migrations` found nothing relevant (only an unrelated storage-quota string in `lib/scriptos/revisions.ts:62`).
- (c) pre-publication pass: NOT CHECKED (the repo is described as already public; the statement "The repository is already public" cannot be checked from code).

## Summary of replacement wordings (STALE-DONE)
1. 4.1 uploads: "Cancel on uploads is built; left (S): a visible Retry on a dropped upload."
2. 4.1 music: "Previous is built; left: album art and a Spotify Premium check."
3. 4.1 undo: drop "the island showing the pending undo (the O slot)" from left (`EcosystemTaskbar.tsx:415`).
4. 4.10 schedule versions: shapers (not only the owner) can save and restore (`canWriteVersions`); a `schedule.write`-only member cannot.
5. 4.12: `script_versions` was dropped in `20260926030000`, so "exists" is wrong; say a history needs a new table.
