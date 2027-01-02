# 2027-01-02: primitives on the self-tape page (3.73 Wave 2)

`app/(suite)/cast/[token]/page.tsx` (the page a performer opens from a tape link) moved to the shared `Button`, `Input` and `Textarea` (4 raw controls). Raw controls 340 → 336. Copy, order and behaviour are unchanged; the Send button keeps its left alignment and the note field's character count clears the button.

Verified: typecheck; `e2e/casting-tape-requests.spec.ts` passes on the local stack (the first run after a fresh server timed out on the team's cast list and passed on rerun, same after the change and before it); the page was looked at at 1280 and 390 px.

**Controls that need a design decision, not a swap** (the rest of mobile, projects, brief, shell and public): `components/mobile/Capture.tsx` tiles and record buttons, `MobileTabBar` (no phone opens it), `EcosystemTaskbar`, `ProductionManager` (task toggles, add buttons with tinted skins), `BriefPanel` chips and tabs (pressed states), `CavernVisualizer` select, `CommandPalette` and `ShortcutsOverlay` inputs (own look), the Settings sliders, and the `welcome` and `call` pages' class-skinned buttons (`skip`, `path`, `confirm`, `secondary`), which would change look.
