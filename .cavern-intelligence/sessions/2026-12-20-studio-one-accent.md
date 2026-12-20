# 2026-12-20: the Studio's one accent, last violet uses (3.75 item 5)

Swapped the remaining `var(--violet)` in the Studio's cut-script, transcript and on-set styles, the tab and rail focus rings, and the island's Section chip for `--accent`, which `.page` derives from the Studio colour. The on-set scene number's hard-coded indigo is `rgba(var(--accent-rgb), 0.18)`. `.dept_edit` keeps violet (a department colour, not chrome).

**Found, not built:** the ScriptOS rail resize is already on `main` (`components/editor/panelResize.tsx`, Dec 12 panels). Items 3b, 4, 6, 7 of 3.75 are untouched: path addresses touch about 50 files and proxy/auth redirects, so they need their own PR.

Verified: typecheck clean; lint; vitest on components/studio, lib/ui, scripts (design census baseline regenerated after the shrink). Not verified: by eye in a browser, and `npm run build` was not run.
