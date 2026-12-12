# 2026-12-12 — ScriptOS 3.70 remainder 2: Bible cast/save/first-line, References swatches/save

Owner Dec 12 01:09 "Go", ledger order after remainder 1.

## Shipped in this PR
- **Bible cast chips**: the cast as a chip row (colour dot, name, who
  plays them) that opens the profile — the long cast is scannable
  without expanding every row.
- **First-line jump**: an open profile offers "First line →", landing
  the caret on the character's first spoken line.
- **Profile save state is honest**: `saveCharacterProfiles` resolves
  true only when the database write lands (errors were swallowed);
  the profile says Saving… / Saved / Couldn't save.
- **References swatches**: named colours (Ember, Sky, …), 28px targets,
  pressed state + "tap again to clear"; note and colour both report
  Unsaved / Saving… / Saved / Couldn't save from the real write result
  (`useEditorScenes` setNote/tag now resolve boolean).

## Verification
Typecheck, targeted eslint, CharacterBibleModal + SceneReferencesPanel
tests locally; results on the PR's Verified line. E2E editor-find-cast
walks chips + first-line; scheduled suite.
