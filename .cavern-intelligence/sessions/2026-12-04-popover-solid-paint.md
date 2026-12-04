# Popovers take the solid panel paint — Dec 4, 2026

From the owner's phone shots (Dec 3, 2026, 22:59): the island's open
panels — notifications, the projects list, the sound player — were so
translucent the page ghosted through them and their text collided
with it.

Two of the three were the defect the design-consistency audit named:
the projects popover (EcosystemTaskbar) and the sound popover
(GlobalAudioWidget) painted `var(--surface)` inline, which under the
frosted themes is a low-alpha tint — blur or no blur, the page shows
through. The notifications panel already carried the sanctioned
recipe (solid `--bg-3`; under frost a 96% mix with blur(28px)
saturate(1.3)) and is the model.

Fix: one shared `.island-popover` paint in globals.css carrying that
recipe; both popovers take the class and drop their inline surface,
border, shadow and backdrop paint (their layout styles stay inline).
The dock's own frost is untouched — frost is a keeper; panels are
not glass.

Pins: components/shell/popover-paint.test.ts (3).

Reconciliation (same night): the sound player's blur is pinned by
S-D7 to the --frost token — the token is how every frost switch,
reduced transparency included, governs blur. So the class carries
paint only (background, border, shadow); both popovers keep an
inline backdropFilter reading var(--frost, none). One paint
mechanism, one blur mechanism, no ghosting either way.
