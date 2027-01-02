# 2027-01-01 — a long island label is cut inside the island (3.69)

Peter's island audit asked how each app's island looks at phone and desktop width. Measured with a real browser over 14 pages (Home, Projects, a project, Studio Home, Write, Library, Prep, Post, ScriptOS, Lounge, Portfolio, Jobs, Community, Settings) at 390 and 1280 px in three states (rest, pointer near, key held): spacing, text size (nothing under 11 px), cut-off text and how much of the page it covers (rest 7 to 8%, open 17 to 22%; 25 to 29% on the phone where a page publishes two jump chips).

One real defect: a page's jump chip such as "Lock down HOUSE 0, HOUSE 1, HOUSE 2 +2 — 60 scenes blocked" (the brain's need, on the project page and every Studio tab) ran past the screen's edge at 390 px. Chips and toggles now shorten the text with an ellipsis inside the island's width (`.chipLabel`), and the whole label is the control's title. Nothing else measured wrong.

Not done: the phone's round add button sits over the right end of the open island (it belongs to the page, not the island).

Verified: see the pull request.
