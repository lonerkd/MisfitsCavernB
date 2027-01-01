# 2027-01-01 · Locked scene numbers in the editor's panels, and the review dialog on a phone

Script analytics (timeline tooltips, character presence), the timing panel ("first seen scene") and the breakdown panel heading now say a scene by its locked number (`12A`) when the script has one, and by position otherwise: `sceneLabels` is passed from `EditorRightRail`. No migration. The review dialog's footer note (Review into a branch, 4.12) took six narrow lines beside the buttons at 390 px; it now wraps onto its own line (`flex: 1 1 220px`).

Verified: `tsc` clean; `ScriptAnalytics.test.tsx` has a case for labelled scenes; the review dialog was looked at at 390 px on the local stack (no sideways scroll, 390 of 390). Not verified: the panels with a locked script in a browser, and a real phone.
