# 2026-12-07 — casting: shared reads

`CandidateShortlist` is mounted once per character and each read the project's candidate photos, tapes and library lists. Those four
reads in `lib/supabase/casting.ts` now share one request per project for 1.5 s (`sharedRead`); attach/detach of a photo or tape
drops the cache, failures are never kept. No visible change, no migration. Unit test in `casting-photos.test.ts`.
