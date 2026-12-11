# 2026-12-10 — Wave 3 remainder: portfolio covers from the Library

The last Wave 3 slice (backlog 3.65): portfolio-manage cover fields stop being
raw-URL paste fields. Both the new-piece form and each piece now show the
whole thumbnail as a button, with Choose from Library and Remove beside it;
the chosen address waits in state on the new-piece form and saves through the
existing `setPortfolioCover` on a piece. No schema change.

- `lib/portfolio/cover.ts` — the pure rules, mirroring what `/m/<id>` serves:
  a linked https image as-is; an upload only while published (`shared`), not
  hidden, from a link- or public-shared project, stored as its stable
  `/m/<id>` address; otherwise a refusal in plain words (not-image, archived,
  hidden, unpublished — "turn on Include in share link" — private-project,
  not-https, no-image). Full matrix in `cover.test.ts`.
- `lib/supabase/media.ts` — `listOwnCoverImages(userId)`: the person's own
  image media across projects (embed `projects(title, visibility)`), newest
  first, capped at 60, archived/unpublished included so the picker can show
  why; `signedThumbUrls` for upload thumbnails.
- `components/portfolio/CoverPicker.tsx` — suite Modal, one click picks and
  closes, unpublishable images disabled with their reason, current cover
  marked, empty state points at a project's Studio Library. `CoverField` is
  the manage-screen row. Tiles and thumbnail are the Button primitive
  (whole-card), so the primitive-adoption baseline only shrank (manage:
  button 9 → 6, input 3 → 2); the census shrank with it (rawButton 1032 →
  1029, rawInput 375 → 374, offScaleSpacing 880 → 879, offScaleIcons 482 →
  481). Three manage-screen raw buttons became primitives on the way
  (New project, Add your first piece, Add media; sentence case now).
- The media-link field stays a link — the piece itself lives elsewhere — and
  is labelled as one ("Link to the piece (YouTube, Drive or image)").
- e2e: `portfolio-page.spec.ts` seeds a linked still and an unpublished
  upload, asserts no cover link fields remain, the picker disables the upload
  with its reason, and picking the still saves `cover_url`.
- Bible 07-network updated; inventory regenerated (manage now reaches the
  `project-media` bucket). Backlog 3.65 records the slice and files the
  `cover_media_id` fork (cover follows the Library item instead of freezing
  an address; migration + owner call, not built).

Verified: typecheck, lint (0 errors, 6 pre-existing warnings), full unit
suite, production build, census + primitive ratchets. Not verified: no
browser look was available in the worktree session, and no real-account
Library pick has been made — the picker against a person's actual Library
(published upload through `/m/<id>` on a public piece) is the residual gap
for the preview eyeball. The e2e spec is written but not run here (needs the
local stack).
