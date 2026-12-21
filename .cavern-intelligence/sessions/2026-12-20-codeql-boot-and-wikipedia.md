# 2026-12-20: two of backlog 3.84's five default-suite results fixed in code

Local CodeQL (default `javascript-code-scanning` suite, CLI 2.27.7) on main `88212cc` reported the five results of 3.84. Two are fixed here and no longer reported by the same scan:
- `lib/os/boot.ts:121` (`js/clear-text-storage-of-sensitive-data`): the offline profile cache stored `{...data, __uid: userId}`, and `userId` came from the `signInWithPassword` result. The row already carries its own `id`, so the cache is now the row alone and `readCachedProfile` compares `id` (caches written before still carry `__uid` and still read).
- `app/api/links/route.ts:22` (`js/request-forgery`, the Wikipedia summary fetch): `wikipediaSummaryUrl` built the host from the link's own language label. The host now comes from a fixed list of Wikipedia editions (`WIKIPEDIA_EDITIONS`); a link in another edition is read as an ordinary page through `safe-fetch`.

Still reported, with the reasons in 3.84: `components/ui/Avatar.tsx` (the check is inline and tested; the query does not model it), `lib/integrations/safe-fetch.ts:108` (the SSRF guard itself), `scripts/demo/build.ts:62` (MD5 as a stable uuid; ids are on production). Nothing was dismissed or suppressed.

Verified: `tsc`, eslint on the touched files, vitest on `lib/integrations` and `lib/os`, local CodeQL re-scan (5 results before; the boot and links results are gone after).
