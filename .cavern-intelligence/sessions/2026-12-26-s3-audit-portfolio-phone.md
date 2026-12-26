# 2026-12-26: three S3 phone flaws from the ledger (BACKLOG 3.89)

No S2 (reveal-blocking) flaw is open in 3.89, so this takes two S3 lines of the shell batch.

- **Admin › Audit log at 390:** the search and the action filter now wrap, so the search keeps at least 240px and the filter drops under it. The placeholder loses its "..." and serial comma.
- **Manage portfolio at 390:** a piece's header wraps; the title keeps at least 200px and the four buttons go under it instead of squeezing it to a narrow column.

- **Settings at 390:** the search placeholder is now "Search settings" (the examples were cut to "island, grain, quiet h"); done after #1644 landed, since that PR rewrote the page.

Three ledger lines removed; the shell batch's only line left is the island dock row.

**Verified:** see the PR's Verified line.
