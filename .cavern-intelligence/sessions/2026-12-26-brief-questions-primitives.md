# 2026-12-26 — Admin brief questions: the add form on shared controls (3.73)

`app/(suite)/admin/brief-questions/page.tsx`: the add-a-question form's five raw inputs and its options textarea now use the shared `Input` (small) and `Textarea`; the page's private `field` style is gone. Labels and behaviour are unchanged. New spec in `e2e/admin-actions.spec.ts` adds a question through the form and reads the row back; the three brief-question specs pass on the local stack, and the form was looked at (controls match the Phase and Answer-is selects beside them).
