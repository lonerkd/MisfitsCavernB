# 2026-12-25: the flaw sweep over every route (BACKLOG 3.89)

The sweep now writes `report.jsonl` (sideways overflow, em dashes, raw status words, page errors) and crops a phone shot to the
screen's width: a full-page capture could come out wider than the screen and showed a blank strip that is not in the app.

## Coverage

250 shots, no capture failures, no page errors.

| Routes | Widths | States |
|---|---|---|
| 8 signed out: landing, auth, showcase, privacy, terms, shared project, press kit, shared script | 1440, 390 | one (no project of their own) |
| 39 signed in: home to the admin pages, 18 Studio views | 1440, 390 | demo project, 120-character title, empty project |

The shared project, press kit and shared script show their "not found" screens (the demo world shares none of them), so their
real layouts are **not** covered. Admin pages are covered but their long and empty states do not differ by project.

## Flaws

The shots were read as contact sheets; small type was not read line by line, so copy flaws rest mostly on `report.jsonl`
and the copy audit's inventory.

- S1: none seen.
- S2: six on phones or in Studio cards, fixed in #1634 (card padding, scene swatches, Home button, job page switch, job card,
  portfolio media fields).
- S3: ten open in the ledger.
- Owner decisions: none.

The measured overflow was 0 everywhere even where things ran off screen (the page clips), so it does not replace looking.

**Verified:** see the PR's Verified line.
