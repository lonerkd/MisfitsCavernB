# 2027-01-01: staging confirmed at `main` through `20261228020100`

After the owner logged in (`npx supabase login`, 2027-01-01), the Supabase CLI was linked to staging (`srltiosyxvvtlsitiqqy`) and `npx supabase migration list --linked` was read — the exact check STATE's handoff said had never been done ("whether `20261228000400`…`20261228020100` are on staging is not confirmed").

**What the list shows.** 48 local migration files have no same-named row on staging and 48 staging rows have no same-named local file. They pair 1:1 in order, and each staging row's timestamp is at or after its local file's timestamp (the first pair: local `20261116000600` ↔ staging `20261219075555`; the last: local `20261228020100` ↔ staging `20261228215856`). The push-time stamps match the CLI/MCP `apply_migration` pattern recorded elsewhere in `database-and-security.md` §3. Staging is therefore at `main` through `20261228020100`; nothing is pending there before the next apply.

**Access now available from this machine (for later slices).** `npx supabase link --project-ref <ref> --yes` works without a DB password; `npx supabase db query --linked --project-ref <ref>` answered on staging (275 history rows) and production (277). The first remote apply path for a new migration file is to run the file through `db query --linked --project-ref <ref> -f <file>` and record the version. The blanket `db push` must not be used: the 48 version-mismatched rows would make it try to re-apply those files.

STATE updated: item 00000's staging line now states the confirmation and the pairing; item 2's heading says both databases match `main` through `20261228020100`; the Agents screens line records the owner's 2026-12-31 green look.
