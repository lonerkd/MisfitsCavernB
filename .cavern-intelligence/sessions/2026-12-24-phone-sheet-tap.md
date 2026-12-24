# 2026-12-24: the phone editor's sheet keeps focus and a half-typed note (BACKLOG 3.44)

Chasing a reported swallowed tap on the sheet's **Scene** tab: the tap itself lands on `main`, upright and sideways. Two real faults turned up around it.

- `BottomSheet` moved focus to the panel again on every render of its owner (a new `onClose` each time), pulling it out of the field being typed in; typing sideways lost the words. It now moves focus only on open and close.
- Switching tabs unmounts the Notes panel, and the unsaved note went with it. The draft is now held in memory per person, project and script (`lib/notes/useNoteDraft.ts`); a reload still drops it.

**Left:** sideways, the sheet is so short that the tabs scroll away while typing a note; a finger scrolls back to them. The other sheets' own drafts were not looked at. No real iPhone was used (the keyboard is faked).

**Verified:** see the PR's Verified line.
