# Cast is casting, Crew is people — Dec 5, 2026

The third overlap in step (d) of the plan "Production tools by workflow stage". Cast (the
cast breakdown) and Cast & crew (the crew list plus the Casting Board) both showed who
plays each character. The owner chose: Cast is casting, Crew is people (decision card,
2026-12-05).

- `CastBreakdownView` takes the crew from the Production tab and renders the Casting
  Board under the breakdown (also when the script has no characters yet). The casting
  brief hint moved with it.
- `CrewView` is titled Crew (label `PRODUCTION_VIEW_LABELS.crew`), without the board.
- Every casting link opens Cast: the two casting milestones, Readiness's "Cast it", the
  brain's scene needs, the brief's casting move, the casting director's workflow step.
  The Production tool card in `TOOLS` keeps "Cast & crew" (it gates both views).
- Role toolkits and workflows that named the retired Wrap view now name Reports.
- e2e: the casting specs open `view=cast`; the accessibility scan adds it; headings
  and buttons say Crew.

Checked: typecheck, lint, the unit suite, `next build`.
