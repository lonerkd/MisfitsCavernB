# Permissions redesign: `can_shape_project` delegates to capabilities (design, 2026-11-30)

**Status: design only.** Nothing in this document is built: no code, migration or access rule has changed. The owner approved the direction ("can_shape_project delegating to capabilities: go, design the whole thing") and asked to see who gains and who loses before anything changes. This continues [the role model](2026-11-13-role-model.md) (steps 2 and 3 left `can_shape_project` alone on purpose: "doing that is a behaviour change").

Every rule below was read from the **latest** definition in `supabase/migrations/` and cross-checked against the live policy list in `supabase/schema.fingerprint` (checked on `origin/main` at `331e7ebf`). Anything I could not check is marked **(unverified)**.

---

## 1. In plain words (for the owner)

**Today** there are two kinds of people on a project besides you: people who can *change* things (a "lead" or "contributor"; the database calls this `can_shape_project`) and people who can only *look* (a "viewer"). Lead and contributor are treated exactly the same. On top of that sits the role system built on 13–15 November: each person's craft (Producer, Gaffer, Writer…) gives them named permissions ("See the budget", "Issue call sheets"…), and you can switch any of them per person on the crew card. But only the budget, casting and paperwork listen to those permissions. Everything else still asks the old yes/no question: "is this person a lead or contributor?"

**The change:** the old yes/no question stops being a fixed rule and becomes a permission like the others, and each place that used it asks for the specific permission that fits. So a gaffer who is a contributor can still do the general work of the project, but can no longer, for example, issue call sheets, approve hours, send signing requests or post jobs that hire people onto the project. Those go to the roles whose job it is, and you can still grant any of them to anyone in one click (the existing "Ask the owner" button and the crew card already do this).

**Who gains:** nobody outside the project, nobody invited-but-not-accepted, and nobody on a private project. The only gain is small: a view-only member whose role already lets them **read the paperwork** (a producer or coordinator you invited as view-only) will also see the paperwork's signing requests and its activity lines, which today only contributors see. They already see the documents themselves.

**Who loses:** contributors and leads lose the specific actions their craft does not cover. The biggest losers are people with **no craft set**, or a craft with no permissions yet (Actor, Stunt performer, Voice actor, Investor, Press, Distributor or festival guest): they keep general work and lose the rest. You (the owner) lose nothing. Section 3 has the full table.

**Two real holes this closes** (found while mapping, both inside a project, neither reaches an outsider):
1. **Anyone who can change the project can cast an actor through a job post**, even though casting itself needs "Decide casting": they post a casting call, accept the applicant, and the hiring function casts them (`respond_to_application` is a definer function and writes `character_castings` past its policy).
2. **Signing requests** (who signs what, and their names) are readable and creatable by every contributor, while the paperwork they belong to is limited to roles with "See paperwork". The paperwork activity lines leak the same way.

### Decisions you need to make (each with my recommendation)

| # | Question | My recommendation |
|---|---|---|
| D1 | What does a member with **no craft** (or a craft with no permissions, like Actor or Investor) get? | Keep **general work** only (a new permission "Work on the project" that every lead and contributor holds by default) and nothing area-specific. The crew card already nudges you to set a craft, and you can grant anything per person. |
| D2 | Should **lead** mean more than contributor? (Today they are identical.) | Yes, one thing: a lead can **hire onto the project** (department heads hire their own team). Everything else stays the same as a contributor. |
| D3 | Who holds the **four new permissions** by default? | *Work on the project*: every lead and contributor. *Answer the project brief*: Producer, Line producer, Production manager, Showrunner, Director, Writer, Story producer. *Publish share links* (board and script links to outsiders): those seven plus Story editor and Post supervisor. *Hire onto the project*: Producer, Line producer, Production manager, Production coordinator, Showrunner, Director, Casting director, plus every lead (D2). |
| D4 | **Character cards, arcs and relationships** become writers' work ("Write the script"). Producers, ADs and department heads keep reading them but stop editing. OK? | Yes. They are the story bible; the script supervisor and the director already have the permission or can be granted it. |
| D5 | A view-only member who can read paperwork also reads **signing requests** (the one gain). OK? | Yes: it matches the documents they already read. The alternative (require "Edit paperwork") makes the gain zero but hides the signing status from the people who check it. |

Before the step that removes access, I will list the real members on production who would lose something (a read-only query; numbers are **unverified** today: the last count, 2026-11-14, was one member of 24 without a craft) so you can set crafts or grant permissions first.

---

## 2. Inventory: every use of `can_shape_project` today

### 2.1 The helpers as they are now (latest definitions)

| Helper | Latest definition | Rule |
|---|---|---|
| `internal.can_shape_project(pid)` | `20261015040416_crew_permissions_fix.sql` | creator, or a crew row with `role in ('lead','contributor')`, `status` confirmed (null counts as confirmed), on a project whose `visibility <> 'private'` |
| `internal.can_access_project(pid)` | `20261114000200_invitations_answered.sql` | creator, or a confirmed crew row (any tier, viewer included) on a non-private project |
| `internal.is_project_member(pid)` | `20261114000200_invitations_answered.sql` | a confirmed crew row on a non-private project (not the creator) |
| `internal.is_project_creator(pid)` | `20260926000000_baseline.sql` | `projects.creator_id = auth.uid()` |
| `internal.has_capability(pid, cap)` | `20261113000200_capabilities.sql` | the capability exists, and: creator → all; else a confirmed crew row on a non-private project, where an `edits` capability also needs `lead`/`contributor`, and the per-person override (`crew_capability_overrides`) wins over the union of the primary craft's and the extra crafts' (`project_crew_crafts`) templates |
| `public.my_capabilities(pid)` | same | the caller's capability keys |

**The private-project rule** is the same in all of them and stays: on a private project only the creator has any access; crew rows (any tier, any craft, any override) count for nothing.

Capabilities today (15, `20261113000200`): `script.write`, `breakdown.write`, `schedule.write`, `callsheet.issue`, `locations.write`, `media.write` (all edits), `media.approve` (not edits), `budget.read` (no), `budget.write` (edits), `casting.read` (no), `casting.decide` (edits), `paperwork.read` (no), `paperwork.write` (edits), `review.request` (edits), `review.approve` (no). No later migration adds, removes or changes a capability or a template row (checked: no other `INSERT`/`DELETE` on `capabilities` or `craft_capabilities`). Templates are admin-editable data, so **production's rows may differ from the migration (unverified)**.

Crafts with **no template row** (they hold nothing): Actor, Stunt performer, Voice actor, Investor, Distributor or festival guest, Press, and any craft an admin added later **(unverified)**.

### 2.2 Policies (live, from `schema.fingerprint`)

R = read (SELECT), I = insert, U = update, D = delete. "Proposed" is the capability the rule would ask for. *New* marks the four new capabilities (section 2.5).

| Table | Policy (op) | What it protects | Proposed |
|---|---|---|---|
| `activity_feed` | "activity insert" (I), "activity view" (R): rows with `metadata.audience = 'shapers'` | only the paperwork writes use that audience (`lib/studio/api.ts` 1104–1144) | `paperwork.read` (the `'shapers'` audience is reread as "paperwork") |
| `ad_references` | "ad references read" (R) | an ad project's client references (written by the owner only) | `project.edit` *new*, no change in who |
| `brand_rules` | "brand rules read" (R) | the ad project's brand kit (owner writes) | `project.edit` |
| `entities` | "entities read" (R), the `kind = 'brand_rule'` branch | the brand rules' graph mirror | `project.edit` |
| `budget_fringes` | add (I), change (U), remove (D): `can_shape AND has_capability('budget.write')` | the budget's fringes | `budget.write` alone (the `can_shape` half is redundant: an edits capability already requires lead/contributor) — no change in who |
| `budget_item_fringes` | add (I), remove (D): same pair | fringes on a line | `budget.write` alone — no change |
| `change_acknowledgements` | "change acks view" (R), others' rows | who has said "seen" to a director's change | `project.edit` (unchanged); candidate for `callsheet.issue` later |
| `character_arcs` | insert (I), update (U), delete (D) | the story bible | `script.write` |
| `character_cards` | insert, update, delete | the story bible | `script.write` |
| `character_relationships` | insert, update, delete | the story bible | `script.write` |
| `deliverables` | insert (I), update (U; only `kind, max_chars, max_seconds, words_per_second, notes` are granted) | an ad piece's specs | `review.request` |
| `item_versions` | "versions update" (U: send, confirm the client's decision), "versions delete" (D, drafts) | the review cycle; `item_versions_guard` allows only draft→sent and confirming after the guest decided | `review.request` |
| `jobs` | "Authenticated users create jobs" (I) when `project_id` is set | posting a job that hires onto the project | `crew.hire` *new* |
| `links` | "links delete" (D, someone else's link), "reference links delete" (D) | tidying the graph's links | `project.edit` |
| `mood_boards` | view (R, `private` boards), insert/update/delete (`view` and `private` boards) | boards that are not open to everyone | `media.write` |
| `mood_board_items` | insert/update/delete on non-open boards | cards on those boards | `media.write` |
| `mood_board_pins` | insert/update/delete on non-open boards | pins on those cards | `media.write` |
| `mood_board_shares` | view, insert, update, delete | a board's public link (outsiders read through it) | `share.publish` *new* |
| `production_records` | add (I), edit (U), remove (D): `can_shape AND (kind not money OR budget.write)` | department records (gear, permits, wraps, props…) and the money kinds | non-money kinds: `project.edit` (unchanged); money kinds: `budget.write` alone (no change) |
| `project_audio_references` | "audio refs insert" (I, tagging a scene or role), "audio refs update" (U) | music tags on the project's soundtrack | `media.write` |
| `project_brief` | insert, update, delete | the project brief every tool adapts to | `brief.write` *new* |
| `review_links` | read, insert, update, delete | client review links (a token outsiders use) | `review.request` |
| `schedule_versions` | add (I), remove (D); view (R) is `can_shape OR schedule.write` | named snapshots of the stripboard | `schedule.write` for all four (view is unchanged in who: `schedule.write` already implies shaping) |
| `signing_requests` | read (R), create (I) | documents sent to a person to sign | read `paperwork.read`, create `paperwork.write` |

Storage (`storage.objects`): **no live policy uses `can_shape_project`**. `project-papers` moved to `paperwork.write`/`can_read_paper` in `20261114000100` (its first version in `20260928100000_documents.sql` is superseded). `project-media` uses `can_access_project`/`is_project_creator`.

Realtime (`realtime.messages`, `20261116000300_private_realtime_all.sql`): **no topic rule uses it** (topics use `can_access_script`, `can_view_channel`, `can_access_project`). But `postgres_changes` follows each table's SELECT policy, so narrowing a read policy above (review links, signing requests, boards, brand rules) also narrows who receives those live events. That is the intended effect; the persona tests should include one realtime check for `signing_requests`.

Superseded uses (not live, listed so nobody re-reads them as current): `money.sql` (vendors, expenses, timesheets), `documents.sql` (project_documents, papers bucket), `advisor_fixes.sql` 115–119, `hiring_loop.sql` (first `respond_to_application`), `phase_gates.sql` (first `media_lifecycle_guard`), `production_records.sql` (first version).

### 2.3 Functions and triggers (latest definitions)

| Function | File | What `can_shape_project` decides there | Proposed |
|---|---|---|---|
| `public.issue_call_sheet` (definer RPC) | `20260928060000_call_sheets_issue.sql` | who may issue a call sheet (error text: "Only the owner and leads issue call sheets") | `callsheet.issue` |
| `internal.notify_stale_call_sheets` | `20261129000200_context_notices_slice_3.sql` | inlines the shape rule to decide whether the sheet's issuer still gets the "stale" notice | `callsheet.issue`, through the new `member_has_capability` (2.5) |
| `public.project_availability` (definer RPC) | `20260929030000_availability.sql` | who sees crew's dates away | `schedule.write` |
| `internal.timesheets_guard` (trigger) | `20261015_timesheets_guard_sync.sql` (sorts after `20261015040416`; **ordering by the CLI unverified**, both versions agree on this point) | who may set a rate and a status other than "submitted" | `budget.write` (the timesheet *policies* already use it since `20261114000100`) |
| `public.respond_to_application` (definer RPC) | `20261019000000_hiring_integrity.sql` | whether accepting an applicant may add them to the project's crew (and cast them for a casting call) | `crew.hire`; a casting call additionally needs `casting.decide` |
| `public.void_signing` (definer RPC) | `20261118000200_signing_requests.sql` | who may void a pending signing request | `paperwork.write` |
| `internal.scripts_share_guard` (trigger) | `20261006000000_script_share_links.sql` | who may turn on a project script's public link | `share.publish` |
| `internal.media_lifecycle_guard` (trigger) | `20261031000100_phase_gates_fixes.sql` | who may archive or restore a library item (archiving takes it off the share link) | `media.write` |

Also relevant (they do not call `can_shape_project` but copy `has_capability`'s logic by hand, so they drift if it changes): `internal.budget_check_over` (latest `20261127000200_review_fixes.sql`, earlier copies in `20261121001000` and `20261122000500`) decides who hears an over-budget alert by inlining the `budget.write` rule for *other* users. The redesign gives them one helper (2.5).

### 2.4 Client mirrors

`useCanShape(projectId, isOwner)` (`lib/brief/index.ts` 162) reads the caller's `project_crew` row and answers `lead|contributor` and confirmed. Its callers, and the capability each should ask through `useMyCapabilities().can(...)` (`lib/roles/capabilities.ts`):

| Caller | Gates | Proposed |
|---|---|---|
| `app/(suite)/projects/[id]/page.tsx` 51 | editing the brief | `brief.write` |
| `app/(suite)/call/[id]/page.tsx` 78; `CallSheetsPanel.tsx` 210 | issue, "Edit in Studio" | `callsheet.issue` |
| `CallSheetsPanel.tsx` 93; `CrewView.tsx` 45 | crew's dates away (`useProjectAvailability`) | `schedule.write` |
| `app/(suite)/editor/page.tsx` 191; `app/(suite)/soundtrack/page.tsx` 44 | music tags | `media.write` |
| `components/ad/BrandKitPanel.tsx` 23 | reading the brand kit | `project.edit` |
| `components/ad/DeliverablesPanel.tsx` 43 | deliverable specs | `review.request` |
| `components/editor/ShareScriptButton.tsx` 26, 36 | the script's public link | `share.publish` |
| `components/studio/boards/BoardsPanel.tsx` 63 (+ `canEditBoard`, `lib/studio/boards.ts` 91) | editing non-open boards; the "Share link" button | `media.write`; share link `share.publish` |
| `components/studio/media/MediaDetail.tsx` 28 | Archive / Restore | `media.write` |
| `StripboardView.tsx` 56 + `canWriteVersions` (`lib/studio/schedule-versions.ts` 109) | saving, restoring, deleting schedule versions | `schedule.write` |
| `components/studio/tabs/ReviewPanel.tsx` 26 | send, delete draft, confirm, review links | `review.request` |

Already on capabilities (no change): `MoneyView` (`runsBudget` = `budget.write` for hours), `PaperworkView` (`paperwork.write`), `PoView`, `ClaimsView`, `CastingBoard`, `ProductionManager`, `BreakdownView` and `ScenesTab` (`budget.read`). Pure (`lib/roles/core.ts`): `resolveCapabilities`, `describeRole`, which must learn the tier baseline (2.5) so the crew card and the role sentence match the database.

### 2.5 The design

1. **Four new capabilities** (all `edits = true`, so a viewer can never hold them, however granted):
   `project.edit` "Work on the project" (area Project), `brief.write` "Answer the project brief" (Project), `share.publish` "Publish share links" (Sharing), `crew.hire` "Hire onto the project" (Crew).
2. **Tier templates as data**: a new table `tier_capabilities (tier, capability)` beside `craft_capabilities`, same policies (everyone reads, admin writes). Seed: `lead → project.edit, crew.hire`; `contributor → project.edit` (D1, D2). `has_capability` takes the union of the tier's and the crafts' templates, then the override, then the ceiling, exactly as now.
3. **One rule, two entry points**: `internal.member_has_capability(pid, uid, cap)` holds the logic; `has_capability(pid, cap)` becomes `member_has_capability(pid, (select auth.uid()), cap)`. The over-budget alert and the stale-call-sheet notice use it instead of hand-copied joins. (`member_has_capability` is `internal`, not callable through the API; it goes on the definer allowlist, `database-and-security.md` §2.D, with "answers for a named user; only other definer functions call it".)
4. **`can_shape_project(pid)` becomes `has_capability(pid, 'project.edit')`.** With the tier seed above this is the same set of people as today (creator; confirmed lead/contributor; non-private). The difference: the owner can now switch "Work on the project" off for one person on the crew card.
5. **Each use moves to its own capability** (tables 2.2 and 2.3), area by area, in the order of section 5. What stays on `can_shape_project` at the end: `ad_references`, `brand_rules`, the brand-rule entities, `links` tidying, `change_acknowledgements` view, and non-money `production_records`. (Scoping production records by kind to department capabilities is a later step, not part of this redesign.)
6. **`useCanShape` becomes `can('project.edit')`** in step 1 (so it also follows "View as", which it ignores today), then disappears as each caller moves.

---

## 3. Who gains and who loses

Computed from the templates in `20261113000200_capabilities.sql` plus the recommended seeds for the new capabilities (D1–D3). "=" unchanged, "−" loses, "+" gains. Today every lead and contributor has every column; viewers, pending/declined invitees and outsiders have none.

Columns: **Gen** general work (brand kit, link tidying, who-acknowledged, department records) · **Brief** · **Story** character cards/arcs/relationships · **Rev** versions, review links, ad deliverables · **Share** public board and script links · **Boards** non-open boards, archive library items, music tags · **Sched** schedule versions and crew dates away · **Call** issue call sheets · **Hours** approve hours and set rates · **Sign** signing requests (read / create, void) and paperwork activity · **Hire** post a project job and hire.

| Who | Gen | Brief | Story | Rev | Share | Boards | Sched | Call | Hours | Sign | Hire |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **Owner** (creator) | = | = | = | = | = | = | = | = | = | = | = |
| Contributor · Producer | = | = | − | = | = | = | = | = | = | = | = |
| Contributor · Line producer / Production manager | = | = | − | = | = | = | = | = | = | = | = |
| Contributor · Showrunner | = | = | = | = | = | = | − | − | − | − | = |
| Contributor · Writer | = | = | = | = | = | = | − | − | − | − | − |
| Contributor · Story editor | = | − | = | = | = | = | − | − | − | − | − |
| Contributor · Director | = | = | = | = | = | = | − | − | − | − | = |
| Contributor · First AD | = | − | − | − | − | = | = | = | − | − | − |
| Contributor · Second AD | = | − | − | − | − | = | = | = | − | − | − |
| Contributor · Production coordinator | = | − | − | − | − | = | = | = | − | = | = |
| Contributor · Production accountant | = | − | − | − | − | − | − | − | = | = | − |
| Contributor · Location manager | = | − | − | − | − | = | − | − | − | = | − |
| Contributor · Casting director | = | − | − | − | − | = | − | − | − | read =, create − | = |
| Contributor · DP, Gaffer, Key grip, Production designer, Art director, Costume designer, Sound mixer, Sound designer | = | − | − | − | − | = | − | − | − | − | − |
| Contributor · other crew crafts with only `media.write` (camera, grip, art, wardrobe, makeup, PA, script supervisor, composer…) | = | − | − | − | − | = | − | − | − | − | − |
| Contributor · Editor | = | − | − | = | − | = | − | − | − | − | − |
| Contributor · Post supervisor | = | − | − | = | = | = | = | − | − | − | − |
| Contributor · Music supervisor | = | − | − | − | − | = | − | − | − | = | − |
| Contributor · Client | = | − | − | − | − | − | − | − | − | − | − |
| Contributor · Actor, Stunt performer, Voice actor, Investor, Press, Distributor (no template) | = | − | − | − | − | − | − | − | − | − | − |
| Contributor · **no craft** | = (D1) | − | − | − | − | − | − | − | − | − | − |
| **Lead** · any craft | as the contributor row, and **Hire =** (D2) | | | | | | | | | | |
| **Viewer** · craft with `paperwork.read` (Producer, Line producer, Production manager, Coordinator, Accountant, Location manager, Casting director, Music supervisor) | nothing today; after, only the Sign read | | | | | | | | | **+ read** (D5) | |
| **Viewer** · any other craft, or none | nothing today, nothing after | | | | | | | | | | |
| **Pending or declined** invitee | nothing today, nothing after (`has_capability` requires confirmed) | | | | | | | | | | |
| **Outsider** (Riley) | nothing today, nothing after | | | | | | | | | | |
| **Anyone on a private project** except the owner | nothing today, nothing after | | | | | | | | | | |

Notes on the table:
- "Story −" for producers is D4. "Hours −" means only that a contributor without `budget.write` can no longer set a rate or a decided status on their *own* new timesheet (the guard allowed it; the policies already stop them touching anyone else's).
- Any "−" can be undone per person by the owner (crew card switch, or the "Ask the owner" request from the person), with no deploy.
- Multi-craft people get the union (a writer-director has both rows).
- **No row gains anything except D5**, and every gain is inside a project the person already reads. No outsider, invitee or private-project crew gains anything, because `has_capability` keeps the creator / confirmed / non-private gate.

---

## 4. Where the interface and the database disagree today

| # | Disagreement | Effect | Fixed by |
|---|---|---|---|
| 1 | Casting through a job post: `respond_to_application` (definer) casts an applicant for a casting call when the poster can shape the project; `character_castings` itself needs `casting.decide`. | Any contributor can recast a character the casting board would refuse them. | Step 3 (`crew.hire`, and `casting.decide` for a casting call) |
| 2 | `signing_requests` read/create and `void_signing` use `can_shape_project`; `PaperworkView` shows signing only with `paperwork.write`; documents need `paperwork.read`. | Every contributor can read who signed what and create signing requests through the API. | Step 2 |
| 3 | Paperwork activity (`audience: 'shapers'`) is visible to all contributors; paperwork is capability-scoped. | Titles of paperwork actions reach people who cannot read paperwork. | Step 2 |
| 4 | `issue_call_sheet` says "Only the owner and leads issue call sheets" but allows any contributor; the `callsheet.issue` capability exists and is unused; the UI gates on `useCanShape`. | The message, the role sentence and the rule disagree. | Step 5 |
| 5 | `timesheets_guard` decides approvals and rates with `can_shape_project`; the timesheet policies and `MoneyView` use `budget.write`. | A contributor can set their own rate on a new entry. | Step 4 |
| 6 | `useCanShape` ignores "View as" (the owner previewing a role still sees every shaping control), while the capability screens follow the preview. | The preview is half true. | Step 1 |
| 7 | `useCanShape` ignores the private-project rule. | Harmless today (crew cannot open a private project at all), but a wrong mirror. | Step 1 |
| 8 | `budget_fringes`, `budget_item_fringes`, money `production_records`: `can_shape AND budget.write`; `schedule_versions` view: `can_shape OR schedule.write`. | Redundant halves; no wrong answer. | Step 1 |
| 9 | `budget_check_over` (three hand-copied versions over time) inlines `has_capability` for other users. | Drifts silently when the rule changes (it would miss the new tier templates). | Step 1 |
| 10 | **Outside this redesign, recorded so it is not lost:** about 40 tables write through `can_access_project` alone, which includes view-only members: `scenes`, `scripts` (update), `shoot_days`, `call_sheets`, `call_sheet_calls`, `breakdown_elements`, `breakdown_categories`, `project_locations`, `media` (update), `campaigns`, `characters`, `post_*`, `set_log`, `shots`, `timeline_items`, `worlds` and others (full list: `grep "^policy public" supabase/schema.fingerprint` filtered to INSERT/UPDATE/DELETE/ALL with `can_access_project` and no shape or capability). `item_versions` insert is the same. | A viewer can change the script, the schedule and the breakdown through the API; the capabilities `script.write`, `breakdown.write`, `schedule.write`, `locations.write`, `media.write` exist and are unused there. Whether the interface hides these controls from viewers is **unverified**. | Not this plan: a follow-up ("the viewer ceiling"), after this one lands. It is the bigger change and needs its own who-loses table. |
| 11 | `lib/os/types.ts` 97 and `lib/os/guards.tsx` 6 say every permission is mirrored by `useCanShape`. | Stale comments. | Step 9 |

---

## 5. Rollout: small migrations, each with persona tests, and rollback

Rules for every step (RULES 4, 5): a new migration (never edit a merged one), snapshot and types in the same PR, a persona test in `tests/integration/` per step (owner ✅, the role that keeps it ✅, the role that loses it ❌, viewer ❌ unless D5, pending ❌, outsider Riley ❌, a crew member on a private project ❌), the matching UI change in the same PR, applied to production then staging from the file as written, then the drift check. One PR open at a time for this work (deploy budget).

| Step | Migration | Behaviour change | Persona tests |
|---|---|---|---|
| **0** | none | none | A read-only query on production: confirmed lead/contributor members with no craft or a template-less craft, and the production `craft_capabilities` rows compared to the migration. The owner sets crafts or grants before step 2. |
| **1** | `…_capabilities_tier_and_delegate.sql`: the four capabilities and their craft seeds (D3); `tier_capabilities` + seed (D1, D2); `member_has_capability`; `has_capability` rewritten on it; `can_shape_project` → `has_capability(pid,'project.edit')`; `budget_check_over` and the notice use `member_has_capability`; drop the redundant halves (item 8) | **None** for existing people (proved by test). New: the owner can switch "Work on the project" off per person. | An equivalence test: for owner, lead, contributor, viewer, pending, declined, outsider, and crew on a private project, `can_shape_project` answers as before; plus "override project.edit off → refused". `lib/roles/core.ts` learns tier templates (unit). `useCanShape` → `can('project.edit')`. Performance: `EXPLAIN ANALYZE` a 1,000-row `entities` and `production_records` read before and after (**unverified**: `has_capability` is costlier per row than the old helper). |
| **2** | `…_paperwork_signing_by_capability.sql`: `signing_requests` R → `paperwork.read`, I → `paperwork.write`; `void_signing` → `paperwork.write`; activity `'shapers'` → `paperwork.read` | Holes 2, 3 closed; D5 gain | `signing-requests.test.ts`, a new activity case; one realtime case (a contributor without paperwork does not receive a signing insert) |
| **3** | `…_hiring_by_capability.sql`: `jobs` insert with a project → `crew.hire`; `respond_to_application` → `crew.hire`, and `casting.decide` when the job names a character | Hole 1 closed | `hiring.test.ts` (a gaffer contributor ❌ posting, a lead ✅, a coordinator ✅, a coordinator ❌ casting through a job) |
| **4** | `…_timesheets_guard_by_capability.sql`: the guard uses `budget.write` | item 5 | `money.test.ts` |
| **5** | `…_callsheets_schedule_by_capability.sql`: `issue_call_sheet`, the stale notice → `callsheet.issue`; `schedule_versions`, `project_availability` → `schedule.write`; the error text says the permission | item 4 | `call-sheets.test.ts`, `call-sheet-safety.test.ts`, `schedule-versions.test.ts`, `availability.test.ts` (and the other call-sheet tests that issue as Jordan get Jordan a First AD craft) |
| **6** | `…_review_and_sharing_by_capability.sql`: `review_links`, `item_versions` U/D, `deliverables` → `review.request`; `mood_board_shares`, `scripts_share_guard` → `share.publish` | outward links held by fewer people | `versions-reviews`, `review-audiences`, `approval-gates`, `ad-copywriting`, `mood-board-shares`, the script share test |
| **7** | `…_story_and_brief_by_capability.sql`: `character_*` → `script.write`; `project_brief` → `brief.write` | D4 | `character-cards.test.ts`, `brief.test.ts` |
| **8** | `…_boards_library_by_capability.sql`: non-open boards, items, pins, `media_lifecycle_guard`, audio refs → `media.write` | small (crafts without `media.write`) | `mood-boards`, `mood-board-access-pins`, `audio-tags`, a phase-gates archive case |
| **9** | none | docs: `database-and-security.md` (helpers, allowlist rows for every RPC above), `conventions.md`, stale comments (item 11); remove `useCanShape` when it has no callers | the browser specs `e2e/view-as-role.spec.ts` and `e2e/role-scoped-money.spec.ts` extended with one previewed role per step |

Existing persona tests that give Jordan only `contributor` and no craft will fail at steps 2–8 by design: each step gives Jordan the craft that does the work (as steps 3a–3c did) and adds a "contributor with an unrelated craft" ❌ case.

**Rollback.**
- *Per person, instantly, no deploy:* the owner grants the capability on the crew card (an override). This covers any single person who lost something they need.
- *Per step:* a new forward migration that restores the previous policy and function text from the earlier migration file (each step only re-points policies, so the restore is mechanical). Because `can_shape_project` keeps its name throughout, "restore" means pointing the policies back at it.
- *Step 1:* a forward migration that sets `can_shape_project` back to the `20261015040416` body; the new tables and capabilities can stay (unused rows grant nothing once nothing reads them).
- Every step is additive to data (no rows are deleted), so no rollback needs a data restore.

---

## Unverified, in one place

- Production's `craft_capabilities` and `crafts` rows (admin-editable; they may differ from the migrations).
- How many production members have no craft or a template-less craft (last count 1 of 24, 2026-11-14).
- Which of the two `timesheets_guard` versions the Supabase CLI treats as latest (both use `can_shape_project` the same way).
- Whether the interface hides script, schedule and breakdown edits from viewers (item 10).
- The per-row cost of `has_capability` in the policies that would call it (step 1 measures it).
- Old `activity_feed` rows with `audience = 'shapers'` that are not paperwork (the code writes that audience only for paperwork; old data was not checked).
