# 2026-12-26: a kept link's unfurl, and the link words (BACKLOG 3.88, slice 6)

From the slices 4 to 6 build pack (P6), the parts that need no database to build:

- `lib/integrations/link-details.ts`: `linkDetails(url, { fetchText, fetchPage })`, the oEmbed, Pinterest, Wikipedia and page-meta
  branches moved out of `app/api/links/route.ts` with the two fetchers passed in. The route keeps its rate limit, address check and
  responses exactly; it now calls the module.
- `lib/intake/meta.ts`: `unfurlMeta` (title, site, picture, kind; 300 characters a field; https pictures only; under the column's
  4 KB check, dropping the picture then the site; a link that says nothing is stored as `failed_at`) and `unfurled`.
- `POST /api/v1/projects/{pid}/intake/{id}/unfurl` (`lib/api/handlers/unfurl.ts` and its route): the person's own row through RLS,
  a note refused, a done or failed unfurl answered from the row, an 8 s budget, one conditional write (`meta->>fetched_at` and
  `failed_at` both null), and the other tab's answer when it won. Scope `intake.unfurl` (`intake.write` once agents exist).
- `lib/changes/links.ts`: `linkWords` ("marked Scene 12 as coming from …", the other three reserved kinds, "linked … to …", and the
  generic words when an end is hidden or the link is gone) and `isFromSpark`, for the Changes page once it is built.

**Verified:** the four new test files (22 tests pass; the handler runs against `tests/unit-support/fakeSupabase` with a fake fetch,
and `safe-fetch` refusing an internal address is pinned), `npm run typecheck`, `eslint` on the changed files, the full `npm run
test` in the pre-push hook. **Left:** the integration test against the local stack, the meter weight, the panel's queue; see
backlog 3.88. The pack's finding that `GET /api/links` had no session check was checked and is not so: `proxy.ts` answers a
signed-out caller 401 (`SIGNED_IN_APIS`, tested in `lib/proxy-redirects.test.ts`); left is its per-instance, per-IP rate limit.
