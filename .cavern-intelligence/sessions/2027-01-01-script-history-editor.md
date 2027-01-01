# Script history in the editor (BACKLOG 4.12)

Wires the merged `script_versions` table (#1954) into the editor, as its own component (`components/editor/ScriptHistory.tsx`, logic in `lib/scriptos/versions.ts`), one mount line in the editor page and one palette command ("Script history").

- **Autosave:** when the writer leaves (unmount, tab hidden, pagehide) and at most every 15 minutes while the text differs; nothing for an unchanged or blank script. The database is the gate: a refusal stops saving for the session.
- **History dialog:** lists the versions, Compare (the existing diff modal, version against the text now) and Restore (confirms, saves the current text first so it can be taken back).
- **Not a second history:** review versions (`item_versions`, Share › Review) and locked revisions (`script_revisions`) keep their jobs; this is the automatic writers-only safety net.
- Spec: `e2e/script-history.spec.ts`. No migration.
