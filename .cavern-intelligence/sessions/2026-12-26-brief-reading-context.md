# Session - 2026-12-26: the script's reading context reaches Sound's briefs (BACKLOG 3.22)

`scriptBrief(text, context?)` parses with the project's reading context (the cast, the "not a character" verdicts, places). Sound's mood search and scene picker, the Find-from-script panel and the scene timeline's per-scene searches pass the latest script's context (`loadReadingContext`, failing quietly to the old no-context read). 3.82's entry is closed (done and applied). Verified: typecheck, `script-brief`, `components/audio` and `components/studio/media` tests (92). Not looked at in a browser.
