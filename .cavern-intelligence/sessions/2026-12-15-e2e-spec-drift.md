# 2026-12-15 — Four red e2e specs had drifted from the UI

With the local stack running in the cloud container (`2026-12-15-local-stack-smoke.md`) every spec named in the two red issues was run. After the island fix (`2026-12-15-pill-zone-loop.md`) only four still failed, each because the screen changed and the spec did not:

- `admin-actions`: the Make admin / Remove admin buttons carry `aria-label`s that name the person (`Make <name> admin`, `Remove admin from <name>`), and the role reads "Admin" in mixed case.
- `continuity`: print sits behind one "Print suite: the wardrobe and make-up sheet" button (owner, 2026-12-13); the spec opens it, then finds Print / PDF.
- `crew-records`: `getByLabel('Location')` matched the island's handle and two groups as well as the field; it asks for the textbox by role.
- `call-sheet-safety`: the spec pressed the last button named Print, which is now the shooting schedule's; it presses "Print / PDF: the call sheet".

`writing-loop` passes now (its extra word was the render loop). Only specs changed; no app code.

Verified: all four specs, plus `writing-loop`, `portfolio-page`, `editor-*`, `board-slideshow`, `shortcut-search`, `editor-project-script`, ran green against the local stack on a production build of `main` (`f6fa8e4`). Not verified: the scheduled runs themselves (tonight's).
