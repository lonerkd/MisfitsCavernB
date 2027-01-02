# 2027-01-02: primitives on the signing page and the credit request (3.73 Wave 2)

`app/(public)/sign/[token]/SignClient.tsx` and `app/(public)/shared/[token]/AskToBeCredited.tsx` moved to the shared `Button`, `Input` and `Textarea` (12 raw controls; the checkbox stays raw). Raw controls 355 → 343 (`scripts/primitive-adoption-baseline.json`). Copy, order, labels and behaviour are unchanged; the signing page lost its hand-made field and button styles.

Verified: typecheck, eslint on both folders, `SignClient.test.tsx` (4), `e2e/sign-link.spec.ts` (3) on the local stack; the signing page was looked at at 1280 and 390 px (name field, Sign and "I don’t agree" buttons, no wrapping or overflow).
Left in 3.73: the next files in `node scripts/primitive-adoption.mjs`.
