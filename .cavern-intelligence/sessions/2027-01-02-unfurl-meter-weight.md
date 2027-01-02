# 2027-01-02 — An unfurl costs four calls (3.88, slice 2b's meter weight)

`POST /api/v1/projects/{pid}/intake/{id}/unfurl` made the server fetch an outside page (up to 8 s) for the price of one call. It now takes four calls and one write (`lib/api/limits.ts`): from a person's 120 calls a minute that is 30 unfurls a minute, the same ceiling `/api/links` gives a person since #2060. A cached answer still costs the same single take, since the meter is taken before the row is read; the database bounds one take at 10 calls, so no migration. The ceilings themselves (`internal.api_limits`) are untouched.

**Verified:** `tests/integration/api-intake-unfurl.test.ts` gains a test that reads `internal.api_meter` (4 calls, 1 write per unfurl); 7 of 7 with `api-intake` on the local stack (25 in all); the unfurl handler's unit test now pins `p_calls: 4`; typecheck, lint and `lib/api` unit tests. The change has no screen.
