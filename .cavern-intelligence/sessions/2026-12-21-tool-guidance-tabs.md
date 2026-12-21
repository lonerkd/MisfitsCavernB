# 2026-12-21: the tool guide note on Story (scenes), Post and Share (P3, second slice)

`ToolGuidance` now takes a Studio tab as well as a Production view: `stepForTab` (`lib/guides/tool-guidance.ts`) finds the guide's step whose place is that tab (Story's scenes section, Post, Share), preferring the guide's own next step. Same controls as before (I did this, Not now, Mute for this project); nothing shows when guidance is off or muted, or while the tab is locked. Mounted in `StoryTab` (scenes only), `PostTab`, `ShareTab`.

**Ledger:** slice = guide note on Story/Post/Share · this PR · tests: `tool-guidance.test.ts` (2 new), e2e Post and Share · next: the step's brief question in the tool, structure answer.
**Owner-gated, not done (Peter, 2026-12-21):** applying `20261221120000_call_sheet_reminder_dates` to production and staging (merged in #1347; the notice titles on production stay "Today/Tomorrow" until Peter applies the file byte for byte, then the drift dispatch). STATE's migration line stays at `20261220140000` until then.

Verified: vitest (lib/guides, components/guides, components/studio), tsc, eslint; production build on the local stack and `e2e/tool-guidance.spec.ts` (2 passed: Money mute as before; Post shows "Add your first cut", Share shows "Share it"); the Post screenshot looked at.
