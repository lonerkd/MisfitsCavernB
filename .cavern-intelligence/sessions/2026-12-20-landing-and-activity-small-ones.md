# 2026-12-20: three small items from the live walk (3.83)

**Found by reading the code against 3.83's "small ones":** the Studio's breadcrumb already names the project in every section (`StudioBreadcrumb`), the sign-in buttons share one label helper (no capitals beside Google), and the auth heading comes from `authHeading`, so those entries were stale and are removed.

**Fixed:** (1) the landing's View Work goes to `/portfolios`, where published work is, not the empty `/showcase`; (2) Overview's Recent activity folds consecutive repeats by one person ("moved to production" seven times) into one row with a count (`collapseActivity`, fetches 40, shows 8 runs); (3) Safety's footer says "Paperwork", the name the tool has.

**Left in 3.83:** stored notices keep "tomorrow" (a migration, rides solo), the project page's Production layout, split screen's script, the island going stale, the rest of the small list.

Verified: see the pull request's Verified line.
