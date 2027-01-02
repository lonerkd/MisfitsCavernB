# Editor raw controls to the shared ones, slice 1 (3.73)

Script editor files only (`components/editor`); Harvest keeps the rest of 3.73. No change to behaviour, copy, keyboard, focus or ARIA.

- References panel note: `<textarea>` to `Textarea` (auto-resize off, same three rows, same save-on-blur).
- Rename place (Scene panel): `<input>` to `Input` size sm, still named by its wrapping label, datalist kept.
- Character Bible "Cast as": `<select>` to `Select` size sm, same label, value and disabled rule.
- Baseline and design census shrunk (4 raw controls).

What the editor still holds (47 raw controls) is mostly bespoke by design: the writing surface itself (`WriteView`, `EditorCenterViews` textareas, which must stay raw), the script-title rename in the header, thumbnail tiles, radio chips, round transport buttons and the phone bar. Moving those to `Button` would change their look and sizes (32 / 40 / 44) and is left for a design call.

Verified: unit tests, lint, typecheck; `e2e/character-rename.spec.ts` and `e2e/editor-find-cast.spec.ts` pass on the local stack; each control looked at in a browser at 1400 px (an extra frame on the note box from a leftover inline style was found and removed).
