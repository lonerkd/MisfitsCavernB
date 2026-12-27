# Session - 2026-12-27: a long Button label wraps (BACKLOG 3.89)

`.btn` was `white-space: nowrap`, so a long label ran past the button's edge at 390 px (found by `/dev/primitives`). It now wraps (`white-space: normal; max-width: 100%; text-align: center; overflow-wrap: anywhere`); a button's width is still its label's until the container is narrower. No migration.

**Verified:** `components/ui/button-wrap.test.ts`; the matrix opened at 390 px (the long labels wrap in every variant); the theme scan at 390 over 28 screens is clean (no sideways scroll, text reads). Not looked at on a real phone.
