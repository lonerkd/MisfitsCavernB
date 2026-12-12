# 2026-12-12 — ScriptOS overhaul S5: tools creation-first (3.70)

Owner Dec 12 00:03 "K cont". S3 landed #1117, S4 #1118. Audit first: the
rail's tools were mostly honest; the lying UI was specific.

## Shipped in this PR
- **Bible Relationships persist.** They lived in `useState` and vanished on
  reload (RULES 1). Now real `character_relationships` rows via
  `lib/characters/arcs` — the same store Studio character cards use — names
  mapped through `nameToId` both ways, unknown names refused with a toast,
  and no project means an honest note instead of a form that forgets.
  Test-pinned (add writes a row, saved rows return, ghost name refused).
- **Analytics visuals are verbs.** Timeline segments and Scene Breakdown
  rows were hover toys; both are now jump buttons (`onJumpToScene` was
  already passed in). The legend reads its colours from `sceneTypeColor`
  itself, so INT/Day and INT/Night no longer share one swatch.
- **Discs say their state.** ViewToggle rows, Breakdown Tag mode and
  DiffModal Review show On/Off words beside the lamp (owner Dec 11 disc
  language).
- **Element status rides SteppedDisc** (Needed → Sourcing → Ready), in the
  editor and Studio breakdown both; the hand-rolled segmented radiogroup is
  gone.
- **Title Page is preview-first:** the page it produces, live, above the
  fields, on the `--page-*` tokens; labels are words ("Draft date", not
  camelCase split apart).
- **Filters speak FilterBar:** Compare versions' change filter and
  TrackTagger's role pick (native select retired there).

## Named remainder (not orphaned — backlog 3.70)
Rail Script de-stack (Analytics closed by default, Character Report folded
into Timing), Bible cast chips + profile save state + first-line jump,
References swatches/note save state, Cue card verbs + phone form, music
de-duplication + own-query Spotify search, SectionHeader whole-card click,
Character Presence jump cells. Next run takes these in that order.

## Verification
Typecheck, lint, targeted tests, build locally before push; results on the
PR's Verified line. E2E: analytics jump asserted in editor-gutter; runs in
the scheduled suite.
