# 2026-12-24: island-call spec closes an island its own second press pinned (#1496)

Note written after the merge: #1496 landed without one, which failed `checks` on `main` (`c541cf19`). One e2e spec changed (`e2e/island-call.spec.ts`); no app code. What it does and why is in the PR.

Verified: `node scripts/check-sessions.js` passes with this note. The spec was not run by the session writing the note.
