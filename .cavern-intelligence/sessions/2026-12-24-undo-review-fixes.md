# 2026-12-24: fixes from the review of the undo close-out (BACKLOG 3.60)

The risk bot rated the close-out high (it touched `lib/supabase/progress.ts`) and auto-merge landed it before the review RULES 11 asks for. The review, run afterwards, found:

- two quick undos of candidate photos or tapes could leave one missing from the screen (a 1.5 s read cache);
- a capture sent while "Discard this capture?" was open stayed in the library without a word;
- an extra craft was still removed with no Undo;
- smaller: a finishing step's Undo could overwrite a file attached meanwhile; two quick meal-plan removals could bring the first back; the away-dates toast promised an Undo that might not exist.

All are fixed. A second review, on this pull request, found that a discard during an upload still let the capture land, that two quick meal-plan removals still raced, and that a storage error read as "already sent": fixed too.

Still open: meal plans written from two devices at once (BACKLOG 3.64).

**How to apply:** turn on auto-merge only after reading the risk bot's comment.

**Verified:** see the PR's Verified line.
