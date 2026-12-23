# Session - 2026-11-30: the crew spec follows the pending card's wording (#731)

The one failure in nightly run 46389723902: `crew-craft.spec.ts` looked for "What X can do" on a pending invitee's card, which says "will be able to do" since #877. The spec now expects that and the not-yet-accepted line. `island-projects-keys.spec.ts` failed once and passed on retry in the same run; not changed.
