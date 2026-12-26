# 2026-12-26: the packs' Overview, looked at (BACKLOG 3.80 C)

Walked Music, Book, Design, YouTube and Blog / Newsletter projects signed in on a production build against the local stack, Studio Overview at 1280 and 390 px: no horizontal overflow at either width, each pack's own tabs and stages show. Found and fixed: the Overview's two empty hints spoke film ("Prep › Breakdown can build a budget from the script", "Start the screenplay…") on packs with no production layer. `lib/os/overview-hints.ts` (unit-tested) picks the words by `usePackShape().layers`; film's text is unchanged.
Left (in 3.80 C): the milestone card's "Usually: Director, Director of photography" on a Music milestone, and film tools shown as locked tiles in a pack's toolkit.
Verified: typecheck, the new unit test, the walk above. The two hints were not re-looked at after the change (only the build before it).
