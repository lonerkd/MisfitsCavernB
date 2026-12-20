# 2026-12-20: the gate lets a duplicate-version migration be renamed

Two merged PRs (#1285, #1287) shipped migrations with the version `20261220110000`; a fresh database applies the first and silently skips the second. The fix is a rename of the one that was applied nowhere (#1290), but `migrations-append-only` fails every rename of a merged migration, and the gate runs from the base branch, so #1290 could not change the rule for itself.

**Rule now:** a rename is exempt only when it is byte-identical (git `R100`), its old version is shared by two or more migration files on the base, and its new version is not used on the base. Any other edit, delete or rename still fails, including one in the same change. `contextFromGit` computes `duplicateRenames`; `evaluate` reads it. Tests: `scripts/pr-gate.test.mjs` (rule cases, and a real temporary git repository where only the shared-version rename is exempted).

**Owner note:** the exception cannot tell which of the two files production holds, so renaming the wrong one is still a human check (here: production holds `format_stages`, so the feed file moves).

Verified: `npx vitest run scripts/pr-gate.test.mjs` (14 pass), eslint on the two files. Not verified: the gate on a live PR (#1290 is the first).
