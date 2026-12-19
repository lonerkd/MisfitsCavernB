# 2026-12-19: the landing lists only work from published portfolio pages

**Ask:** the live walk (`2026-12-19-live-walk.md`, backlog 3.83) found the signed-out landing listing "New work" from a portfolio page its owner had not published, a project the owner keeps confidential; the channel asked for the migration as a priority.

## Built

- **Migration `20261219180000_recent_work_published_pages.sql`**: `get_recent_work` lists a public piece only when its owner's `profiles.portfolio_page` is `public`, the rule `list_public_portfolios` already keeps; same signature, security and grants. No owner data is changed: a piece keeps its own visibility, it just stops reaching the landing until its page is published.
- `tests/integration/portfolio-visibility.test.ts`: a public piece is left out while the page is off, and listed once it is public.

## Verified

Typecheck and lint ran here. This container cannot pull the local Supabase images, so `schema.fingerprint` was written by hand: the new function's `pg_get_functiondef` text was built from staging's current definition (whose md5 matched the committed fingerprint, `ba3609…`) with the new body swapped in, and hashed the way `fingerprint.sql` does. CI's `database` job runs the drift check and the persona test. Backlog 3.83's first item is done.

