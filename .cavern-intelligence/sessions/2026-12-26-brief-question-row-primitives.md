# 2026-12-26 — Brief question editor on the shared fields (3.73)

`components/admin/BriefQuestionRow.tsx`: its twelve raw inputs and one textarea moved to the shared `Input` (size sm) and `Textarea`; the local `field` style is gone. Raw controls 746 → 733 (inputs 145 → 133, textareas 29 → 28); the census and the adoption baseline were rewritten smaller. `e2e/admin-actions.spec.ts` (7 tests, including both brief-question editors) passes on the local stack and the form was looked at. Also: the §1 "Services" line no longer lists SMS (`CANON.md` §3: no SMS for now).
