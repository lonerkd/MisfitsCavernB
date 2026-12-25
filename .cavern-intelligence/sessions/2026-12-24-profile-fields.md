# 2026-12-24: the profile fields use the shared Input and Textarea (BACKLOG 3.73)

- Five fields moved with no visible change, the focus ring and placeholder grey included (`profile.module.css`). New `e2e/profile-fields.spec.ts` types, saves and reloads them.
- A style comparison must also read `::placeholder`: the primitive sets its own colour.
- Seen, not changed: these fields' visible labels are not tied to them (no `htmlFor`).
- CodeQL flagged the avatar field's text reaching `<img>`. `Avatar` now passes the address through `encodeURI` (escapes and brackets kept), which the query recognises; the older allow-list alone it did not (3.84). Reproduced and checked with the CodeQL CLI locally.

**Verified:** see the PR's Verified line.
