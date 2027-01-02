# 2027-01-02: a document's versions panel (3.91) and a stale 3.18 note

- `document_versions` (`20270102030000`) had no screen. A document's edit card on Paperwork now lists its versions, lets people who can write paperwork add (a label and an optional link) and remove one, and lets the project owner approve or withdraw one. It mirrors the media Versions panel (`lib/supabase/document-versions.ts`, `DocumentVersions.tsx`, four unit tests). No migration.
- Not built: a version that is an uploaded file (needs a bucket and policy; links until launch).
- 3.18's "rename a place, then sync fails with ON CONFLICT a second time" was fixed on 2026-12-26 (`20261226180000`, applied, `tests/integration/place-rename-sync.test.ts`); the backlog text still listed it as found. Corrected. No open reproduction of it exists.
- Looked at in a browser on the local stack at 1280 and 390 px (`e2e/document-versions.spec.ts`: add two, approve one, remove one). On the phone the row buttons wrapped mid-word; fixed (the row wraps, the buttons do not).
