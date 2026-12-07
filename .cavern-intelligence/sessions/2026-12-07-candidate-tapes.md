# Session - 2026-12-07: a candidate's self-tape has somewhere to live (BACKLOG 3.51 / 4.15)

Performers have no self-tape tool; the shortlist could hold a photo and a reel link but not a video. Now a Library video or link can be attached to a candidate as a tape.

**Changed (migration `20261207000200`, apply to production then staging, then the drift check):** `casting_candidate_tapes`, the same shape and rights as the candidate photos (`20261127000300`): composite foreign keys keep a tape in its candidate's project, an invoker trigger accepts only a video or link, anyone who can open the project reads, whoever holds `casting.decide` writes. The video is the Library's own media row in the existing private `project-media` bucket, so there is no new bucket and no new storage rule, and attaching a tape never shares it. `CandidateShortlist` shows "Watch tape: <title>" links (a signed link for an upload, the address for a link), a remove button, an "Add self-tape from library" picker, and Undo of a removed candidate brings its tapes back with its photos.

**Verified:** `tests/integration/casting-candidate-tapes.test.ts` (owner, casting director, designer, outsider, anon; repoint refused; cascade on candidate and on media), the index-hygiene test, typecheck, the unit tests in `components/studio`, `lib/studio` and `lib/supabase`, and `e2e/casting-photos-audition.spec.ts` (extended: attach, reload, remove) against a local stack and a production build.

**Left (M):** the performer submitting their own tape (an upload by someone who is not on the project needs a request link or the job application and its own storage rule), a tape on the compare view, inline playback of a stored video.
