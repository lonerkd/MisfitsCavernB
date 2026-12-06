# 2026-12-06: the Actor toolkit no longer says Learn my lines is missing

`lib/roles/toolkit.ts` told an Actor, in the gap list of their toolkit, that "there is no lines-learning or self-tape tool". Learn my lines exists on the crew call sheet page (`app/(suite)/call/[id]/page.tsx`), so only self-tape is missing. The gap now says so, and `lib/roles/toolkit.test.ts` pins it (the gap names Learn my lines, no longer claims it is absent, and still names the missing self-tape tool). BACKLOG 3.63's entry for it is struck through. Found by the alignment audit (`2026-12-05-alignment-audit.md`).

**Verified:** `npx vitest run lib/roles/toolkit.test.ts` (7 passed). A one-line text change in a gap list; not looked at in a browser.
