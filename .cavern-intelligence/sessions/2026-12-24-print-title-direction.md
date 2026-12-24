# 2026-12-24: a printed page's title and kind pick their own direction (3.32)

The owner said yes to the follow-up #1460 left: the print kit's header `<h1>` and kind line now carry `dir="auto"`, so an Arabic or Hebrew title sits on the right like the body under it. English is unchanged. Four tests pinned the old markup (`kit.test.ts`, `kit-branding.test.ts` and its snapshot, `pitch-print.test.ts`); they now pin the new one, and `campaign-print.test.ts` checks an Arabic title.

Verified: see the PR's Verified line.
