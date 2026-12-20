# 2026-12-20: the brief as a rollup, questions asked in the tool that owns them (brief/guide redesign, Slice 2)

**What:** every brief question now has an owning tool (`questionOwner` in `lib/brief/core.ts`): the first place its answers are felt (the crew it asks for, the breakdown it tags), else the tool where its phase is worked (development: Story, pre-production: Schedule, post: Post, delivery: Share); `voice` is asked in Cast. The Story, Post and Share tabs now show the next open question they own, in place, with Undo (`StudioBriefAsk`, the same `BriefHints` the Crew, Breakdown, Cast, Schedule and Lounge already used). The "About this project" panel is a rollup by default (`lib/brief/rollup.ts`: one line per question, the answer in its option words or "not answered" with a link to its tool, and "Next: ..." deep-linked), and the guided up-front pass is kept as carve mode ("Answer them all now" / "Back to the summary").

**No migration:** the owner is derived from what a question implies and its phase, so admin-added questions get one too. A per-question override column is the next step only if an owner wants a question asked somewhere other than its default.

**Verified:** unit tests (rollup, owner, panel rollup and carve), `tsc`, lint; the screens are in the PR's `Verified:` line.
