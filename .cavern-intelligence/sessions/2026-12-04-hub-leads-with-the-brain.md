# 2026-12-04: the hub leads with what needs you

The project hub already computed the brain's answer (the cavern, with its "Next up"), but drew it **under** the Phase, Brief and Guide panels, so "what do I do now?" was a screen and a half down; Home leads with it. The cavern now comes first, then the three panels, then the departments. While the brain reads, a placeholder the cavern's height holds its place, so the panels do not jump down when it lands. (The Nov 26 owner decision, cavern above the stat sections, still holds.)

**Verified:** `hub-order.test.ts` (the cavern before the phase, brief and guide panels; the placeholder), the projects tests and typecheck; the hub looked at on a production build against the local stack, desktop and phone: "Next up" leads, the panels follow, nothing overflows.
**Not verified:** a project the brain cannot read (the placeholder then goes away and the panels move up once).

**Not done:** the Brief and Guide panels are still tall and always open; collapsing them to a summary line once answered is the next slice. Studio Overview shares the Phase panel and still lacks a lead.

**Review fix (Copilot):** the first placeholder was 132 px, but the cavern measures about 295 px on a desk and over 600 on a phone, so the panels would still have jumped. It is now sized by layout (296 desk, 560 phone). The exact height varies with how many rooms need work; the point is to hold roughly the space, not a token strip.
