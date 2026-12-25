# 2026-12-24: brief question edits reach the audit log (BACKLOG 3.14)

Migration `20261224130000_brief_question_edit_log`: a trigger writes who changed a question's words, phase, answer kind or an option's words, from what to what. Saves that change none of those, moves, added options and writes with no signed-in person log nothing. Persona cases in `tests/integration/brief-questions-admin.test.ts`.

**Not applied** to production or staging. Apply it from the file, then run the drift check.

**Verified:** see the PR's Verified line.
