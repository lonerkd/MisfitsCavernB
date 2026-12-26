# Session - 2026-12-26: On set links to the live day, and the audit covers it (BACKLOG 3.51)

On set shows a "Live day" button on a shoot day that is today, opening `/direct/[projectId]`. The phone audit (`scripts/mobile-audit.mjs`) now visits `/direct/<project>`; a new route has no baseline entry, so it must start at zero problems. **Verified:** typecheck and the onset specs, see the PR. **Not verified:** a real iPhone.
