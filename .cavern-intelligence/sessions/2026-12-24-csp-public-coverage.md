# 2026-12-24: the script policy spec walks the public pages and more of the suite (BACKLOG 3.81)

`e2e/csp-report-only.spec.ts` gains two walks: the signed-out public pages (landing, sign-in, reset, privacy, terms, portfolios, a person's page, a public portfolio piece, a shared project) and more signed-in pages (profile, community, the Cavern, portfolio manage, help, the library and its Find, sharing, and the locations, weather, schedule, on set, money, paperwork, crew and cast views, with a dated day at a place with coordinates). No violation; no change to the policy, which stays report-only.

Not walked: admin pages, the token pages for calls, casting, review and signing, and anything that needs a connected outside account.

**Verified:** see the PR's Verified line.
