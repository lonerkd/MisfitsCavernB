# Session - 2026-12-26: the picture master must be a video (BACKLOG 3.52)

The finishing path accepted any library item or link as the picture master's file. Now an image, audio or document attached to the picture master blocks Done with `asset-kind` ("The picture master has to be a video: attach the video file, not an image, sound or document"). Migration `20261228000200_picture_master_is_video` (additive, CREATE OR REPLACE, nothing dropped): `post_step_blockers` checks the stored file (so a stored done master whose file is not a video shows the blocker and stops counting), and `internal.post_items_path_guard` (the trigger) checks the file being attached, because the stored row is not yet the new one inside a trigger; it also re-checks when a done picture master swaps its file. A link (its type cannot be told) and a video are as before. `lib/os/finish.ts` parses and words the new code.

**Not applied** to production or staging; it ran on the local database only (which also needed the already-merged `20261225100000` applied locally). Apply after merge, then the drift check (the fingerprint carries both new bodies).

**Verified:** `tests/integration/finishing-path.test.ts` and `project-state.test.ts` 23 of 23 on the local stack (an image is refused with `asset-kind`, a video is accepted); `lib/os/finish.test.ts` 23 of 23; typecheck clean. No screen changed.
