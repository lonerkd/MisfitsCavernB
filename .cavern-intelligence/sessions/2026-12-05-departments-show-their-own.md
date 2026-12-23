# Each department shows its own breakdown items — Dec 5, 2026

The last overlap in step (d) of the plan "Production tools by workflow stage". Props listed
the breakdown's props, wardrobe, hair and makeup, set dressing and vehicles in one
read-only checklist, beside Costumes and Makeup, which keep their own typed records. The
owner chose: each department shows its own (decision card, 2026-12-05).

- `BreakdownByScene.tsx`: `DEPARTMENT_CATEGORIES` (props: props, set dressing, vehicles;
  costume: wardrobe; makeup: makeup, hair-makeup), `useDepartmentElements` (the
  department's elements by scene in shooting order) and `FromTheBreakdown`.
- Props is titled Props and lists only its three categories; its empty state says where
  wardrobe and makeup went.
- Costumes and Makeup show "From the breakdown" (how many ready, then the scenes) above
  their add form. Nothing is stored differently; nothing is deleted.
- Test: `BreakdownByScene.test.tsx`. `RecordLinks.test.tsx` mocks the new section.

Checked: typecheck, lint, the unit suite, `next build`.
