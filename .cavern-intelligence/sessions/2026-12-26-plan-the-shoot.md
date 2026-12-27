# 2026-12-26: Plan the shoot on the Scenes tab (BACKLOG 3.51, slice 21)

- **Built, no migration:** the Scenes tab's empty state offers **Plan the shoot** for an ad, article or video script the reader finds no section in (`planShoot` in `StudioContext`): each blank-line block becomes a scene (`planSections`). A script that has headings never shows it.
- **The sync keeps them:** the scene sync used to remove any scene the reader did not find, so planned scenes would have vanished on the next load. It now falls back to `planSections` for such a script when the person planned it or it already has scenes; add a heading and the reader's own scenes take over.
- Tests: `e2e/plan-the-shoot.spec.ts` (plan, reload, scenes stay, button gone), `ScenesTab` and `plan-sections` unit tests. Looked at 390 px: the empty state and button read cleanly (the button sits below the fold behind the dock until scrolled).
- Also looked at the readiness print (#1789) as a page: it reads well; Date and State columns widened so a date and "Blocked" no longer wrap.
