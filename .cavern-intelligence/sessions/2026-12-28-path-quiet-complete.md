# 2026-12-28: a finished Path is one quiet line (3.57)

Peter said yes (2026-12-27) to the recommendation on the Path's hidden Next card. Inside the Path panel the card only ever showed "Every step is done." (the guide's own step replaces it while any step is open), so `NextCard` with `bare` and no next step now returns that one line, with no "Next · 12 of 12 steps" eyebrow and no heading. Outside the Path (the card's own frame) it is unchanged. New `components/guides/NextCard.test.tsx` pins both. The §1 bullet is removed from `backlog-detail.md`.

Not looked at in a browser: a project with every guide step done needs seeded data; the unit test renders both states.
