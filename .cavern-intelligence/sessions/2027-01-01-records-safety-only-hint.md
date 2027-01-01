# 2027-01-01: safety-only crew are told why (deep review #1911 P3)

A confirmed contributor whose named craft matches no department (or a department with no record kinds) can write only `safety` (`internal.can_write_record`), but every other tool showed the generic "not your department" note. `readOnlyReason` now returns SAFETY_ONLY in exactly that case (their writable set is `{safety}` alone): the note says the craft is not mapped to a department that saves here, so only Safety is open, and points at Admin › Record departments. No behaviour change; money tools still name the budget, an empty writable set still reads READ_ONLY.

Verified: `npm run test -- components/studio/production/useSettingsList.test.tsx`.
