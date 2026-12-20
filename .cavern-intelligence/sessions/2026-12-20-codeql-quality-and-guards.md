# 2026-12-20: CodeQL quality results and code-level guards

Follow-up to #1298. Local CodeQL (`javascript-security-and-quality`) on main `b76df94`: 95 results; after this change: **28**.

- 61 unused imports removed with TypeScript's own `unusedIdentifier_deleteImports` fix (side-effect imports kept), plus five dead locals (`polar`, `extNight`, `storageError`, `SCENE_PREFIX`, `CACHE_VERSION_KEY`). `WriteFooter.tsx` lost 45 lines of dead imports. `eslint-suppressions.json` shrank (`eslint . --prune-suppressions`), never grew.
- Guards the query can see (the links route and safe-fetch ones were tried and taken back out: GitHub reported the moved lines as two new critical alerts): the service worker refuses a foreign-origin message and a non-same-origin path; the script reader worker checks `origin`. Behaviour is unchanged for every legitimate caller.
- Remaining, with reasons: backlog 3.84. Nothing was dismissed or suppressed; demo ids untouched.

Verified: `tsc`, eslint on touched files, vitest on lib/integrations, lib/scriptos, app, components, lib/os, lib/film, lib/storage, lib/island, lib/split (418 files pass), CodeQL re-scan 95 → 28. Residual gap only a person can close: the Security tab counts.
