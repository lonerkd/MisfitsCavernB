# 2026-12-24: the lockfile's `libc` fields restored (follow-up to the npm audit bump)

#1479 (`npm audit` to 0) was rated risk/high and merged on green checks before its review. An independent reviewer then diffed the old and new `package-lock.json`: no production dependency changed version, resolved host or integrity; every host is `registry.npmjs.org`; no install script was added; the one new package (`@isaacs/nonrecursive-glob-match`, dev-only, by the `minimatch` author) is legitimate. One nit, real: npm stripped `libc` from the four `@next/swc-linux-{arm64,x64}-{gnu,musl}` entries, which can install the wrong libc's binary. Restored here (four blocks, nothing else).

Corrections to `2026-12-24-npm-audit-zero.md`: it said "no `libc` stripping" (wrong, see above) and "parse5 7.0.10 to 7.0.18" (it was `parse5` 8.0.1 to 8.1.1; 7.0.10 to 7.0.18 was `ignore`; `minimatch` went 10.2.6 to 11.0.22).

Verified: lockfile diff against `origin/main` is exactly the four `libc` blocks; `npm ls --all` exits 0. Lockfile only, no screen.
