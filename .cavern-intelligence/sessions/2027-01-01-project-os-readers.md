# 2027-01-01: other packs' readers (3.63 slice 6)

3.63's only named leftover was other packs' readers; the owner's call (Path calls, 2027-01-01) was: a game's non-player speakers become `npc` proposals, music proposes nothing.

- `lib/os/kinds.ts`: the Video Game pack gains an `npc` kind (Character in the game: role, status, note).
- `lib/os/intake.ts`: `intakeKind('Video Game')` is `npc`; the player, protagonist, system and tutorial voices and the show-voice names are skipped; a speaker already an item is not proposed again. The Things panel already shows proposals for whatever kind `intakeKind` names, so no UI change.
- Tests: `lib/os/intake.test.ts` (game and music cases), `lib/os/kinds.test.ts` (kind order).

Not done: nothing buildable left in 3.63. No migration; pack kinds for built-in packs live in the app.
