# 2027-01-02: document versions (3.91 left slice)

BACKLOG 3.91 left: “versions for documents; a version that is an uploaded file; showing the approved version on the share link and the guest review page.” Media already has this pattern (`media_versions`, owner-only approval). This lands document versions; the approved-version guest rendering stays with the unapplied `20270101131000_guest_approved_media` migration (owner’s yes still pending), and uploaded-file versions stay future (a revision as a stored file, not only a link).

Migration `supabase/migrations/20270102030000_document_versions.sql` (additive, nothing invoker/definer-exposed beyond media’s shape):

- Table `public.document_versions`: id, `document_id` FK → `project_documents` CASCADE, `version_no`, label (1–200), `external_url` (https? only), created_by/at, approved_at/by. Unique `(document_id, version_no)` + partial unique index for one approved version; indexes on created_by/approved_by.
- Trigger `internal.document_versions_stamp`: numbers from max+1 on insert and clears any client-sent approval; sets `approved_by` from `auth.uid()` when approval changes.
- RLS follows the document itself: read = `paperwork.read` or the document’s named person (same as `project_documents read`); add/remove = `paperwork.write` (same as the document’s own INSERT/DELETE gates); approve/withdraw = project creator only (`internal.is_project_creator`), column-grant UPDATE (approved_at) only. Closed restrictive `agent scope` policy; grants revoked from anon, SELECT/DELETE/INSERT-cols/UPDATE(approved_at) to authenticated.
- Persona test `tests/integration/document-versions.test.ts` (7 passed): numbering, forged number/arrive-approved refused, one-approved-at-a-time, paperwork holder adds/removes but cannot approve, named viewer reads but changes nothing, outsider/anon nothing, owner removes.

**Applied (R-M, 2027-01-02):** staging then production via `supabase db query --linked --project-ref <ref> --file supabase/migrations/20270102030000_document_versions.sql` and `supabase migration repair --linked --project-ref <ref> --status applied 20270102030000`. Verified both: table present, 5 policies, history row 1. Snapshot + types regenerated; `database-and-security.md` and STATE item 2 updated. Production drift on this branch: run id added after push.

Verified locally: clean `npm run db:reset` + schema reload, `npm run db:drift -- --update` (5134 objects), `npm run db:types`, `npx vitest run -c vitest.integration.config.ts tests/integration/document-versions.test.ts` (7 passed), `npm run typecheck`, targeted `npx eslint` (exit 0). `No e2e update needed: new table and policies only, covered by the persona integration test; no app surface changed.`
