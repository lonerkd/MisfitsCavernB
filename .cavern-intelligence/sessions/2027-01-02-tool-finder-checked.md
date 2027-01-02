# 2027-01-02: the Production tool finder, checked before removing it (3.75)

Asked to fold Production's "Find a tool…" / "All tools (45)" into the rail's search after checking the rail's search reaches every tool on a phone too. Findings, so nobody repeats them:

- The rail lists only the open section's tools; the search that reaches every tool is the command palette (`findTools`, `lib/search/tools.ts`). It finds all 44 Production tools by name (`lib/search/tools-coverage.test.ts`, new); Wrap reports open the daily reports. On a phone it opens from the More sheet's Search row (`MobileTabBar`) and the island's search, as on desktop.
- The finder's "All tools" list is also how six e2e specs check which tools a role or a pack shows, and the one place the Write and Post tools sit beside Prep and Shoot. Taking it out means rewriting those specs and losing that overview, so it is kept and recorded in 3.75 as the owner's call (the smaller step, dropping only the search box, is named there).

No app code changed.
