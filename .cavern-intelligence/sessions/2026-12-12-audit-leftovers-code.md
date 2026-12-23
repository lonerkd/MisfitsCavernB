# 2026-12-12 — Audit leftovers, the code half (3.55, 3.56, 3.62, 3.65)

Owner Dec 12 01:13: "get working now, work w what u have and has been
disregarded". The audits of Nov 27, Nov 28 and Dec 10 left defects in the
backlog that were never fixed; each was confirmed still in the code before
it was touched. This PR is the half that needs no migration.

## Shipped in this PR
- **Co-writing: the reconcile base advances** (3.55). On open the merged
  text was folded in but `baseContent` kept the stale base, so a beat a
  co-writer deleted came back on the next open. `reconcileOpenedScript`
  (`lib/scriptos/cowriting.ts`) returns the server text as the next base;
  a save that lands also sets the base to what it wrote. Tests in
  `cowriting.test.ts`.
- **Co-writing: a save that keeps failing is told and retried** (3.55).
  `saveContent` used to stop until the next keystroke. Now it marks the
  script pending, retries on a backing-off timer (`saveRetryDelay` in
  `send-gate.ts`, 1.2 s then doubling to 30 s), toasts once after the third
  failure ("This script is not saving…") and once when it saves again.
- **Character warnings: a dismissal that fails to save is told** (3.55);
  where dismissals live stays an owner call (RULES 3), left in the backlog.
- **Film grain** (3.55): accepted as device-level (a look setting on this
  device; a failed write leaves the slider where it was). No change.
- **Myers diff memory** (3.55): `array-diff.ts` keeps only the live window
  of the frontier per step, not the whole array (a whole-draft rewrite was
  about 50 MB transient).
- **Unacknowledged call sheets read only what is ahead** (3.62, now done):
  `getUnackedSheets` asks for shoot days from today on and issued sheets for
  those days or dated from today, instead of every sheet and day of every
  owned project. Tests in `lib/supabase/today.test.ts`.
- **Line overrides vanish on a co-writer's delete** (3.65): the list is
  keyed by `id` end to end (`listLineOverrides` selects it), so a Realtime
  DELETE, which carries only the primary key, removes the row.
  `lib/studio/line-overrides-live.test.tsx`.
- **Link layer** (3.56): `ENTITY_KINDS` names `deliverable`, `ad_reference`
  and `brand_rule` like the database; media and document search hits open
  their card in the Studio (`?card=`), not just the tab.

## Not verified
No browser pass from this container for the two toasts (the save-stuck one
needs the server to refuse saves). Unit tests cover the logic.

## Left (backlog)
The migration half (hidden media entity read and crew update, a dismissed
performer's withdraw, schedule versions and casting writes by capability,
omitted scenes in role counts, the shoot-soon notice's day number) is the
next PR, riding solo. Owner calls are listed in 3.55, 3.65 and 3.56.
