# 2026-12-24: the profile fields use the shared Input and Textarea (BACKLOG 3.73)

- Five fields moved with no visible change, the focus ring and placeholder grey included (`profile.module.css`). New `e2e/profile-fields.spec.ts` types, saves and reloads them.
- A style comparison must also read `::placeholder`: the primitive sets its own colour.
- Seen, not changed: these fields' visible labels are not tied to them (no `htmlFor`).

**Verified:** see the PR's Verified line.
