# 2026-12-24: intake's data layer (3.87)

`lib/supabase/intake.ts`: `listMyIntakeKeys`, `addIntake` (dedupes through `dedupeIntake` against the keys already kept, one insert for the batch; if the database refuses it with `23505` because another tab stored one meanwhile, it inserts one by one and counts that entry as a repeat), `removeIntake`. Errors throw, like `brain-decisions.ts`. Nothing in the app calls it yet, and the table exists only once `20261223130000_intake_items` is applied by the owner / migrations lane.

Verified: `tsc`, eslint on the two files, vitest `lib/supabase/intake.test.ts` (6 passed). No screen is new.

Left: the UI; the undecided URL-merge forms (BACKLOG 3.87).

## Review of the merged commit (follow-up)
#1451 was labelled risk/high and merged on green checks before the review RULES 11 asks for; an independent reviewer read `dee5f4e` afterwards. Fixed here: an oversize `raw` (over 20000 code points, the table's `char_length`) is returned in `tooLong` instead of failing the whole batch with `23514`; the write-failure test now lets the read succeed first; tests for the `23505` race fallback, a non-`23505` error in it, too-long and astral-character entries. Left (nits): items stored before a mid-loop throw are not reported; the key read is capped at 1000 rows by PostgREST (the `23505` fallback keeps results correct).

Verified: `tsc`, eslint on the two files, vitest `lib/supabase/intake.test.ts` (10 passed). No screen is new.
