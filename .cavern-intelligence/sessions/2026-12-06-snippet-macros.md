# 2026-12-06 — snippet macros

- **Snippet macros:** `{date}`, `{time}`, `{title}`, `{scene}`, `{cursor}` in a stash snippet are filled when `;word` + Tab expands it; unknown or unreadable macros stay as typed. Pure, no migration (`lib/scriptos/snippets.ts`, `snippets.test.ts`; the editor passes the script title and the scene under the caret).
- **Video clips in the suite recorder: not built, on purpose.** The 2026-12-05 decision stands (BACKLOG 4.1): Capture's Clip opens the phone's own camera app, which records better than `MediaRecorder` video and needs nothing held on the island. I started it, then reverted when I found the decision. Reopen only if Peter asks for in-browser clips.
- Verified: vitest on `snippets`, `npm run typecheck`. Not looked at in a browser (a keyboard expansion, covered by the existing `e2e/editor-snippets.spec.ts` for the plain path).
