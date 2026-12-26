# 2026-12-26: Plan the shoot, the pure logic (BACKLOG 3.51, slice 21, P21b)

`lib/scriptos/plan-sections.ts`: `canPlanSections(format, lines)` and `planSections(format, lines)`. For a `copy`, `prose` or
`video-script` script whose reading has no section (no `slug` line), each blank-line block becomes a scene in order: "{n}. {first
sentence}", cut at 60 characters, with a length in eighths from its lines; at most 50, and blocks past the fiftieth are kept in the
last scene and counted. Checked against the parser first: with headings (caps or `#` in prose, caps spots in copy, section markers
and timestamps in video scripts) the reader already makes scenes, so the pack's "section headings become scenes" was already true
and only the no-heading case needed building.

**Divergence from the pack:** no synopsis per scene; `ParsedSceneInput` (the scene index) has no field for one.

**Verified:** `lib/scriptos/plan-sections.test.ts` (6 tests, run through the real parser), `npm run typecheck`, `eslint`, the full
`npm run test` in the pre-push hook. **Left:** the Scenes tab's empty state and its spec (backlog 3.51).
