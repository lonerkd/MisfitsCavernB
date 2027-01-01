# 2027-01-01: guests see a media item's approved version (3.91)

Owner, 2026-12-27 ("yes on all them", recommendation): guests on shared links and review pages see the approved version, not the original.

- Migration `20270101131000_guest_approved_media.sql` (written, not applied; applying needs the owner's yes). Three invoker helpers in `internal` (`approved_media_view`, `guest_media_thing`, `guest_media_board`), no new SECURITY DEFINER function, no table change. `get_review` (body as in `20270101043500`) and `get_shared_board` (body as in `20261227040000`) use them: where a media item has an approved version with a link, the guest gets that link and the stored file path is left out; otherwise nothing changes. The team's own stored versions and compare are untouched.
- Tests: `tests/integration/versions-anything.test.ts` (a sent media thing, before and after approval, original stored snapshot unchanged) and `tests/integration/media-versions.test.ts` (a shared board card, approve and withdraw). Fingerprint regenerated; `database.types.ts` unchanged (no table change). No browser look: no app code changed; the guest pages render the `media` object they already received.

The link-share lookbook (`get_shared_lookbook`, body as in `20261207001000`) got the same treatment in the same migration, with a test in `media-versions.test.ts` (36 tests across the four related suites pass). The other token readers (press kit, project, portfolio, script, signing) return no media file fields.

Not done: a version that is an uploaded file; versions for documents.
