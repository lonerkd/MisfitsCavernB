# 2027-01-02 — the script editor at 360 px with a long script (3.95 S6)

Pack 52 S6: the editor's margins and toolbars measured with a script that scrolls, not the audit's two-scene one.

`scripts/mobile-audit.mjs` now makes a second script in the audit project (sixty scenes, each with a long place name, a long character name, a parenthetical, dialogue, a transition every fifth scene and one line with no break in it) and opens four states on it at 360 x 740: the page, scrolled half way (`scroll` on a state scrolls the tallest scroller to a share of its height), the View sheet and search. Rows `narrow /editor?script=<id>#editor: long script...` sit in `scripts/mobile-audit-baseline.json` (four new rows, no existing row changed).

Result: no sideways scroll, no control under 44 px, no text under 11 px on all four. The View sheet and search rows carry the dialog's own backdrop as `underBar`, exactly as the short script's do. Looking at the screenshots found two faults the counts do not see:
- The phone bar's small `PROJECT › SCRIPT` label (nowrap) ran under the View button at 360 px. It now has `overflow: hidden` and an ellipsis (`components/editor/PhoneEditorBar.tsx`).
- A line with no break in it (an address) was cut off at the page's edge in Preview. `LinePreview` now has `overflow-wrap: anywhere` (`components/editor/editorPageParts.tsx`); on desktop a line wraps as before unless one token is wider than the page.

No migration, no new token or colour.

Tests: `components/editor/PhoneEditorBar.test.tsx` (the label clips; slim drops it and the view button still names the view) and `components/editor/LinePreview.test.tsx` (the wrap rule); the editor suite still passes.

Also: the 3.53 line in `backlog-detail.md` now says the email filter migration is applied and merged (#2047).

Verified: `node scripts/mobile-audit.mjs out --only-narrow --only-states --update` on a fresh `npm run build` of this branch against the local stack, before and after the two fixes (the screenshots of the scrolled long script at 360 px show the label clipped with an ellipsis and the address wrapped on two lines); `npx vitest run components/editor/LinePreview.test.tsx components/editor/PhoneEditorBar.test.tsx components/editor/PreviewView.test.tsx` 8 passed; the whole unit suite runs in the pre-push hook. Not verified: a real phone.
