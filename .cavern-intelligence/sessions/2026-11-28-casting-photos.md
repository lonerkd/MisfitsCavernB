# 2026-11-27 Casting slice 2: candidate photos and the audition day

**What:** BACKLOG 4.15. Producers attach images from the project Library to a casting candidate (thumbnails on the shortlist, add from a list of library images, remove, failures toast). An audition day, a kind of call sheet: date, general call, slot length, address and notes, a slot per shortlisted candidate (the next free time is suggested, times editable), Issue (notifies candidates who are on the platform and says so when one could not be told), Print / PDF and CSV on the print kit, Copy as text.

**Decisions:** the audition day is its own pair of tables beside `call_sheets` (a shoot call sheet is tied to a shoot day and counted by the schedule, readiness and Today; an audition is not a shoot day). Writes use `casting.decide`; the same migration moves `casting_candidates` writes from creator-only to `casting.decide`, so a casting director can keep the shortlist they decide on.

**Files:** `supabase/migrations/20261127000300_casting_candidate_photos.sql`, `20261127000310_casting_audition_days.sql`; `lib/supabase/casting.ts`, `lib/casting/audition-day.ts`; `components/studio/CandidateShortlist.tsx`, `AuditionDays.tsx`, `CastingBoard.tsx`; types regenerated.

**Review fixes (2026-11-28):** the image-only check now also runs on UPDATE of the photo's media or project (an update could repoint a photo at a video); `created_by` is pinned on insert for days and slots, `created_by`/`issued_by` are kept by trigger on update (issued_by is whoever issued, never a client value); the redundant `casting_candidates` policy block is dropped (20261127000200 already did it); PostgREST embeds name their constraint (composite foreign keys make a column hint ambiguous); a browser spec `e2e/casting-photos-audition.spec.ts`.

**Independent review (fresh agent, 2026-11-28):** no RLS or security findings. Fixed two UI defects: a slot-time edit made while another save was running was dropped (saves now queue), and the time input kept its old value after a refresh (keyed on the stored time). Recorded, not fixed: every shortlist refetches the project's photos (BACKLOG 4.15).

**Verified (first pass):** typecheck and lint clean; unit tests `lib/casting/*`, `lib/supabase/casting-photos.test.ts`; local `db:reset` applies both migrations; `tests/integration/casting-photos-and-audition-days.test.ts` and `casting-candidates.test.ts` pass (22 tests). **Not verified:** the UI by eye in a browser (no spec written for the new panel); apply both migrations to production then staging, then the drift check.

**Left:** a candidate attaching their own photos when applying; per-slot sides; a schedule-view line for audition days (BACKLOG 4.15).
