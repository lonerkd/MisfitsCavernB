# 2026-12-24: `npm audit` reports 0 (BACKLOG 3.1 closed)

`npm audit` listed 11 advisories, all in dev tooling (1 critical `cross-spawn`, 1 high `parse5`, 9 moderate: `minimatch`, `postcss-selector-parser`, `semver` and the `@typescript-eslint` packages that carry them). The plain `npm audit fix` now resolves all of them (the `--force` Tailwind 4 move the item waited for is no longer needed). The change is `package-lock.json` only: `@typescript-eslint/*` 8.71 to 8.77, `cross-spawn`, `parse5` 7.0.10 to 7.0.18, patch bumps, and one new transitive package (`@isaacs/nonrecursive-glob-match`) that the new `minimatch` pulls in. `package.json` is unchanged. Production dependencies were already at 0 (`npm audit --omit=dev`) and are untouched. Item 3.1 is removed from the backlog (its own done-when: `npm audit` reports 0).

Alerts: this session's token still gets 403 on code scanning and Dependabot endpoints, so no alert id was read or changed here; Dependabot alerts for these packages should close on their own once the lockfile is on `main` (UNVERIFIED).

Verified: `npm audit` 0 vulnerabilities after the fix; `tsc` clean; eslint (quiet) clean; vitest 854 files, 6607 passed, 27 skipped; `npm run build` exit 0. Linux lockfile, so no `libc` stripping. No screen is new.
