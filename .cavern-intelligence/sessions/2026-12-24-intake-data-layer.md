# 2026-12-24: intake's data layer (3.87)

`lib/supabase/intake.ts`: `listMyIntakeKeys`, `addIntake` (dedupes through `dedupeIntake` against the keys already kept, one insert for the batch; if the database refuses it with `23505` because another tab stored one meanwhile, it inserts one by one and counts that entry as a repeat), `removeIntake`. Errors throw, like `brain-decisions.ts`. Nothing in the app calls it yet, and the table exists only once `20261223130000_intake_items` is applied by the owner / migrations lane.

Verified: `tsc`, eslint on the two files, vitest `lib/supabase/intake.test.ts` (6 passed). No screen is new.

Left: the UI; the undecided URL-merge forms (BACKLOG 3.87).
