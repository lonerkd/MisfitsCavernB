# Cash flow by shoot day (2026-12-06)

Launch gap "cash flow: by week only". `cashByShootDay` in `lib/studio/cash-flow.ts` puts paid spend, committed spend and rated labour on the shoot day they are dated, in day order, with a running total; Money › Cash flow shows it under the weekly table when any money lands on a shoot day. Same rules as the weekly flow; spend on a non-shoot day stays in the weekly table only. No schema change.

Left: spend dated off a shoot day is not shown per day (by design); a per-department cost per day is not built.
