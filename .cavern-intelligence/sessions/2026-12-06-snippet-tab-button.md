# 2026-12-06 — the phone's Tab button expands snippets

`cycleElement` (the tool strip's Tab on a phone) now tries `expandSnippet` first, with the same macros, one undo step, as the desk Tab does; otherwise it cycles the element as before. Verified: typecheck, eslint on the editor page, `lib/scriptos/snippets` tests. Not verified: a person tapping Tab on a real phone.
