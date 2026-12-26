# 2026-12-25: the keyboard audit's 8 missing focus rings

The two contrast readings (1.02:1 on "Let's build", 2.38:1 on a small ghost button) did not repeat on a rerun of `e2e/accessibility.spec.ts` on the same build: caught mid-animation, nothing to fix.
The keyboard audit's findings: the tool search box drew its ring on its wrapper (`:focus-within`), so the audit now counts a wrapper's ring and waits 120 ms after Tab for a ring that eases in (a false positive). Six editor Colour buttons (`SceneReferencesPanel`) and the Sound timeline's scene buttons (`SceneTimeline`) set `outline: none` inline, which beat the global `:focus-visible` ring (a real gap): the selected mark is now a `box-shadow` and the ring is left to `globals.css`.
**Verified:** `e2e/keyboard-audit.spec.ts` on a production build against the local stack: 8 findings before, 0 after; unit tests for components/audio and components/editor pass (309). Not looked at on a phone.
