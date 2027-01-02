# 2027-01-02 — the /cavern phone audit is green again

**Why it was red.** `/cavern` is the full-screen cave (a fixed layer over the whole page, z-index 20000, with its own controls and a Close). The island sits under it on purpose. The audit counted the island's controls as "under a bar", so the row held three, and the call sheet that the 360 px states seed for today added a fourth (the On set link). The four controls are not reachable there by design, so the count measured the seed, not a defect.

**Fix.** `scripts/mobile-audit.mjs` no longer counts a control as under a fixed layer whose own child is a `canvas` (the cave). Every other bar and backdrop is counted as before. The three `/cavern` baseline rows (portrait 3, landscape 2, narrow 2) are now 0: the ratchet shrank, nothing was raised.

**Also.** The sound timeline's scene names (#2072) were 10 px, and the audit's "no text under 11 px" rule failed on `library&section=sound`; they are 11 px now (`components/audio/SceneTimeline.tsx`).

Verified: `node scripts/mobile-audit.mjs --check` on a fresh build of main with the change, rows for `/cavern` at 0.

**Island notice hold (BACKLOG 4.1).** A notice held on the island no longer runs out while a mouse or pen is on it: `pauseNotice` on pointer enter, `resumeNotice` on leave, which gives back what was left and at least one second. Touch is unchanged. Tests in `lib/island/noticeActivity.test.ts` (3 new). The change is in `components/shell/EcosystemTaskbar.tsx` (two lines in `onEnter` and `onLeave`); the backlog lane's island-caps-layer fix may touch the same file.
