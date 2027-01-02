# 2027-01-02 — The story tools know every seeded format (3.80 G and C)

`formOf` matched a format by name, and Animation and Anime (added after G) fell through to "other": the film words, every structure offered, "New project?". Animation now reads as a film and Anime as a series. `lib/story/forms.test.ts` lists all 21 seeded format names with the form each must be (Notes and Other stay `other` on purpose), so a new seeded format that the story tools do not place fails the test.

- `e2e/story-form-animation.spec.ts`: an Anime project's Story interview opens with the series question ("What is the show, and this episode, in one sentence?"). Looked at 1280 px; `e2e/story-interview.spec.ts` still passes.
- Closes the leftover of C ("aligning G's form names with the three new rows").
