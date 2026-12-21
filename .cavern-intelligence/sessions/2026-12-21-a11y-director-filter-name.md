# 2026-12-21 — an unnamed filter in the Director notebook

A sweep of every text control that has a placeholder and no label, id or aria-label found one real gap: the Director notebook's filter (`DirectorNotebookView.tsx`) was named only by its placeholder. It now has an aria-label. The icon-only buttons without a name (a multiline pattern over `components` and `app`) found none; the other placeholder-only hits sit inside labels.

Verified: eslint on the file; the sweeps above. No unit test (the view needs the settings-list and record-target providers); the accessibility e2e is the guard. Not looked at in a browser: one attribute added.
