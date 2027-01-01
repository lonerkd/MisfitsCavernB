# 2027-01-01 · 3.87 closed: Add link and Add note keep things once

Backlog 3.87 (intake: store what is pasted or jotted, once) read against the code and closed.

**Built here:** the Library's typed forms keep things once, as a paste and Capture already did (`keepOnce`, `lib/intake/keep.ts`). Add link and Add note check the person's kept keys for the project first; a repeat says "You already kept this link (note) in this project." with an **Add it again** button that goes past the check, because removing a Library item does not forget its key, so without it a removed link could never come back by the form. A pasted Pinterest board still notes no key until its pins are added. Pinned by `components/studio/media/AddMedia.test.tsx`.

**Stale lines, found by reading the code:** "no screen lists or removes kept items" is answered by the Sparks list (`components/studio/SparksPanel.tsx`, 3.88 P4b: kept and dismissed, for everything that is not Capture); "staging's applied state not checked" is answered by STATE's 2027-01-01 migration list (staging carries every file through `20261228020100`, `20261223130000_intake_items` among them).

**Moved to the owner list:** which URL forms count as the same link (needs `ik2`), whether a link pasted into the script editor is kept (recommended: no), and whether Capture with no project makes a Notes project. **Moved to To verify:** a voice memo from Capture in a real browser.

No migration. The intake read failing still stops the add, as `keep.test.ts` pins (the outbox retries later; the form shows the error).

Verified: listed in the PR description.
