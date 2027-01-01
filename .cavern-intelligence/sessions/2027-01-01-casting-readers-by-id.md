# 2027-01-01: who is cast is read by the character's id (3.18)

Owner decision: the name-keyed readers move to `character_id`, the stored name as fallback for old rows. No migration (the columns exist).

- `lib/film/casting-names.ts`: `castingName(casting, nameById)` returns the character's current name (upper case) when the casting is linked and the character exists, else the stored label; `nameMapOf`. Unit tests in `casting-names.test.ts`.
- Readers moved: `ReadinessView` (who is cast), `CastBreakdownView` (who plays whom), `LabourSection` (castings priced by the day out of days; `listCastings` now also selects `character_id`) and `lib/brain/assemble.ts` (the brain's cast set). A character renamed since the casting was made now still reads as cast.
- Still by name on purpose: `getCastingsForProject` keys by the stored name for the editor's cue card and the casting board, which read by the name in the script.
- Checked: unit tests for lib/film, lib/brain, components/studio, lib/supabase pass; on the local stack `e2e/readiness.spec.ts`, `e2e/casting-by-character.spec.ts` and `e2e/dood-cast-screenshot.spec.ts` pass.
