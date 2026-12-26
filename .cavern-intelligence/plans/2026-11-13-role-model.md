# The role model: Sam, Jordan and Riley, expanded to the roles on a production (owner, 2026-11-13)

> **Canon (2026-12-26):** this plan is a design record. What is decided, what comes next and in what order live in [CANON.md](../CANON.md); where they disagree, the canon wins.

**Owner's ask (the message was cut off after "in a integrated intuitive way that"):** the three-person model must grow into the specific roles we expect on any project, designed in depth so each action a role may want is catered for, integrated and intuitive. This plan is the design; nothing is built. Companion to [the role completeness map](2026-11-13-role-completeness-map.md) (what each role must be able to finish) and [the Reveal Gate](2026-11-13-reveal-gate.md).

## What exists (checked 2026-11-13)

- **Access** is the project's creator (Sam) plus `project_crew.role` in `lead | contributor | viewer`, with `status` `pending | confirmed | declined` (`20260927020000_crafts.sql`). `internal.can_access_project` reads, `internal.can_shape_project` writes (creator, or a confirmed `lead` / `contributor` on a non-private project); both are used by 39 migrations' policies.
- **Craft** (what a person does): the catalogue already exists as `public.crafts` (about 60 crafts in departments, admin-editable at `/admin/crafts`, `lib/crafts`), a person has one on their profile, and **`project_crew.craft` already records it per project** (a foreign key to the catalogue). *Corrected 2026-11-13: this plan first said craft lived only on the profile and proposed a new `project_role` column; that would have duplicated `craft`, so the catalogue and the column below are the existing ones.* What is missing is not the label but the link from it to rights: a coordinator, a sound mixer and a producer have the same rights today, and nobody is *scoped* by department: any writer sees every budget line, every private note, every casting submission.
- **Pending and declined invitees can read the project** (found 2026-11-13): `can_access_project` counts any `project_crew` row whatever its `status`, so on a non-private project someone who has only been invited, or who declined, reads it. Step 3 should settle whether an invitee should (it is the data the access check is built on).
- Persona tests: Sam (owner), Jordan (crew), Riley (outsider).

## The design: three layers, kept apart

1. **Access tier** (what the database enforces): owner, lead, contributor, viewer, guest. Unchanged meaning; RLS stays the boundary.
2. **Craft on the project** (what the person is on *this* project): `project_crew.craft`, a name from `public.crafts` (the existing catalogue, grouped by department; the 28-role table below is a *view* of it, to be reconciled with the catalogue, and admins add crafts without a deploy). A person holds one today; several (a writer-director) is a decision. A craft's department is what a capability template will key off, never a hand-edited permission list.
3. **Capabilities** (what an action needs): a small named set (`script.write`, `script.comment`, `budget.read`, `budget.write`, `schedule.write`, `callsheet.issue`, `casting.read`, `casting.decide`, `media.approve`, `review.request`, `crew.invite`, `crew.pay`, `settings.write`, ...). A role template grants a default set; the owner can add or remove a capability per person; the UI asks for the capability, never for a role name. RLS checks a capability through one new helper, `internal.has_capability(pid, 'budget.read')`, so each policy says what it protects, and the existing helpers become thin wrappers.

This keeps Sam / Jordan / Riley as the *tests* (owner, someone scoped, an outsider) and adds one persona test per role family.

## Roles (the catalogue)

| Dept | Roles | Default tier |
|---|---|---|
| Story | Showrunner, Writer, Co-writer, Script editor, Story producer | lead / contributor |
| Production | Producer, Line producer, Production manager, Coordinator, Accountant | lead / contributor |
| Direction | Director, First AD, Second AD, Script supervisor | lead / contributor |
| Camera & light | DP, Camera operator, Gaffer, DIT | contributor |
| Art | Production designer, Art director, Costume, Makeup, Props, Location manager | contributor |
| Sound & music | Sound mixer, Sound designer, Music supervisor, Composer | contributor |
| Post | Editor, Colourist, VFX, Post supervisor | contributor |
| Cast | Casting director, Cast member (actor) | contributor / viewer |
| Outside | Client / approver, Investor, Festival or distributor guest, Press | guest |

Creator-lane variants (YouTube, podcast, copy, prose) reuse the catalogue: *Host*, *Editor*, *Sponsor*, *Account lead* map to Director, Editor, Client, Producer, with their own labels in the UI. No new access logic.

## What each family can do (the matrix to implement and test)

Legend: **W** write, **R** read, **C** comment, **A** approve, **-** nothing, **own** only their department's or their own records.

| Capability | Writer | Producer | Coordinator | 1st AD | Director | Dept head (camera, art, sound...) | Editor | Cast | Client | Guest |
|---|---|---|---|---|---|---|---|---|---|---|
| Script | W | R | R | R | W / C | R (own scenes) | R | own sides | version under review | review link only |
| Breakdown / elements | R | W | R | W | R | W own category | R | - | - | - |
| Schedule | R | W | W | W | C / A | R | R | own days | - | - |
| Call sheet | - | issue | issue | issue | R | R | - | own call | - | - |
| Budget | - | W | R (own lines) | - | - | R own department | - | - | summary if shared | - |
| Casting submissions | - | R | R | - | A | - | - | own only | - | - |
| Locations | - | A | W | R | A | W (manager) | - | - | - | - |
| Media / references | W | W | W | R | W / A | W own board | W | R | A on shared | R shared |
| Review of cuts | C | A | R | - | A | C | W | - | A | A via link |
| Crew list and contacts | R | W | W | R | R | R own dept | R | R own call | - | - |
| Paperwork / releases | - | W | W | - | - | W own | - | own | - | - |
| Project settings, delete, invite | - | invite | invite | - | - | - | - | - | - | - |

The rule behind every cell: **a role sees the whole story but only its own money and people-data**, and writes only its own department's records.

## Actions, by moment (the "each possible action" list to design for)

For each role family the design lists the moments they live in, and every action must exist where they are working, not in a global menu: **joining** (accept an invite, see my role, my first task), **prep** (my department's checklist, questions to the director against a scene, requests to production), **the day before** (my call, what changed since I last looked, an acknowledgement), **on set** (phone: my scenes, my notes, a log entry, offline), **after** (wrap my department: returns, releases, credit confirmation, handoff to post), **review** (comment at a time or on a scene, approve a version), **leaving** (keep my credit and contacts, lose access to the rest). The surface for each is the existing island action layer and the tool headers (`ToolHeader`'s Next step reads the person's role).

## Intuitive, integrated

- **One invite does it**: choose a person, choose a role (template), see in plain words what they will and will not see ("Sound mixer: sees the script and schedule, their department's budget, the call sheet; cannot see other departments' budgets or casting"); the person sees the same sentence on arrival.
- **My view**: each role lands on a role-shaped *Today* (the Community "Your day" generalised): my scenes, my tasks, what changed, what I owe. The full tool set stays reachable (the shared graph); what is hidden is irrelevant noise, not access that the tier grants.
- **Why-denied is explained**: a refused action says which capability it needs and who can grant it (a request button for the owner), never a silent empty list.
- **Change impact by role**: a schedule or script change notifies exactly the roles whose capabilities it touches (the call-sheet X3 handoff).
- **View as** (`lib/os/viewAs.ts`, 3.23) gains "view as this role" so the owner sees what each role sees before inviting.

## Build order (each step shippable, persona-tested)

1. **Craft and access, set properly** (S) — **built 2026-11-13**: no new column. Studio › Cast & crew › Recruit offered six hardcoded titles and wrote the choice into the permission tier, which the database allows only as `lead` / `contributor` / `viewer`, so no recruit from it could succeed. It now takes two choices (a craft from the catalogue through `CraftPicker`, and what they can do: crew / lead / view only), `inviteToCrew` files them in their own columns, and the owner can change a person's craft afterwards on the crew card (`setCrewCraft`). Persona test `tests/integration/crew-craft.test.ts`, browser spec `e2e/crew-craft.spec.ts`. Left of this step (S): the same craft control on the project hub's crew panel and on the Jobs hire path's later edits, and reconciling the 28-role catalogue below with `crafts` (add the outside roles — client, investor, press — as crafts in a department, by an admin or a migration).
2. **Capabilities and `has_capability`** (M): the helper, role templates as data, the existing helpers delegate; a persona test per role family (reads and writes allowed ✅, others ❌, Riley ❌). Migrations go to production and staging as usual.
3. **Scope the sensitive data** (M): budget, casting submissions, paperwork and private notes move to their capabilities (today any member reads them); this is the first change that *removes* access, so it needs the owner's go on the default templates.
4. **Role-shaped Today and the invite sentence** (M).
5. **Why-denied and request access** (S).
6. **View as role, and per-role e2e** (M): the two-browser spec per family (writer, coordinator, camera head, editor, cast, client).
7. **Cross-project persistence** (S): a credit per role survives wrap (the portfolio already reads credits).

## Decisions for the owner

- Is the catalogue right (28 roles), and are creator-lane roles just relabels? (default: yes)
- Step 3 hides budget and casting from roles that can see them today: confirm the matrix above as the default, with the owner able to override per person.
- Should a role be able to hold more than one tier at once (a producer who is also the cast)? (default: the highest tier wins, roles add up)

## Owner's answers and what was built (2026-11-13)

**Decided by the owner:** the 28-role catalogue stays (it is the crafts catalogue plus nine added); **several roles per person: yes** ("core for indie"); **which defaults hide budget and casting: left to Claude**, so the templates in `20261113000200_capabilities.sql` are the defaults (a department head sees their own money, a coordinator the budget and paperwork, the casting director the submissions, the producer and the accountant edit the budget, a client approves and nothing else). They only take effect in step 3, and the owner can override any of them per person.

**Step 1 finished:** nine crafts added (Showrunner, Story producer, Production coordinator, Production accountant, Post supervisor, and the outside roles Client, Investor, Distributor or festival guest, Press); the hub's crew panel sets a craft in place.

**Step 2 built:** `capabilities` (15), `craft_capabilities` (the templates), `project_crew_crafts` (several crafts: the primary stays `project_crew.craft`, the others are rows here, and the rights are the union), `crew_capability_overrides` (the owner's per-person grant or removal), `internal.has_capability` (the tier is the ceiling: a view-only member never holds a capability that edits, however it is granted) and `public.my_capabilities`. Nothing reads them yet, so no access changed; the existing helpers (`can_shape_project` and the rest) were *not* made to delegate (the plan said they would): doing that is a behaviour change and belongs with step 3. The crew card (Studio › Cast & crew, owner only) shows a person's other crafts and a "What they can do" list that says where each capability comes from and lets the owner switch it. `lib/roles/core.ts` mirrors the database's answer for the interface (and will say it in words in step 4). Persona test `tests/integration/capabilities.test.ts` (16), unit `lib/roles/core.test.ts`, browser `e2e/crew-craft.spec.ts`.

**Left in step 2's shadow (S):** a pending member's list on the crew card shows the template as if they were confirmed (the database gives a pending member none). **Next (step 3):** point budget, casting and paperwork reads and writes at the capabilities and decide what a person with no craft gets on each (today any contributor reads and writes all of them).

## Step 3a built (2026-11-14): the budget, who is cast and the paperwork follow the role

Migration `20261114000100`: `budget_items`, `expenses` and `vendors` read with `budget.read` and write with `budget.write`; hours are your own, or everyone's with `budget.write` (a department head holds `budget.read` for their own spend, which must not show everyone's hours); casting is still read by the whole crew and written with `casting.decide`; `project_documents` and the `project-papers` bucket read with `paperwork.read` (or a document about you) and write with `paperwork.write`. **What this closed:** `budget_items` had one policy on `can_access_project` for everything, so a view-only member (and a pending or declined invitee) could change the budget, and any confirmed member could recast. **A person with no craft** holds no capability, so they lose the budget and paperwork (production had one such member of 24; the owner can grant per person). The screens say so instead of looking empty: the hub's budget panel, Studio › Money (no budget / read-only / run it) and Paperwork, and the casting board's buttons. Persona test `tests/integration/protected-by-capability.test.ts` (11), browser `e2e/role-scoped-money.spec.ts`. Two existing persona tests (`money`, `documents`) now give Jordan the craft that does the work (an accountant, a coordinator).

**Left, found on the way (BACKLOG 3.50):** the `production_records` kinds that are money (purchase orders, insurance claims…) are still readable and writable by anyone who can shape the project; there is **no way for an invitee to accept or decline** (a Recruit invitation stays `pending` forever and only the owner can update a crew row), which is half of why pending and declined invitees can still read a project; that is step **3b**.

## Step 3b built (2026-11-14): an invitation can be answered, and only an accepted one gives access

Migration `20261114000200`. **What was wrong:** Recruit files a `project_crew` row as `pending` and nothing could move it (only the creator updates a crew row), so every invitation stayed `pending` forever; and `can_access_project` and `is_project_member` counted a crew row whatever its status, so a person who had only been *invited* (or had declined) already read the project, its scripts and who is cast. **Now:** both helpers require `confirmed` (every production row already is, so nobody on a project today lost it); `public.my_crew_invitations()` lists the caller's open invitations with the project's title, the craft, the access offered and who invited them (a pending invitee cannot read the project, so the title cannot come from a plain select); `public.respond_to_crew_invitation(project, accept)` lets the invitee accept or decline their own `pending` row and changes nothing else (not the tier, not the craft), then notifies whoever invited them. The owner can set a declined row back to `pending` to ask again. **The app:** an *Invitations* card at the top of Community › Your day (Accept / Decline; accepting reloads the project list so the project appears). **The persona test caught a second hole while I wrote it:** the `projects` read policy goes through `is_project_member`, not `can_access_project`, so changing only the latter left the project's own row readable to an invitee. Persona test `tests/integration/crew-invitations.test.ts` (9), browser `e2e/crew-invitations.spec.ts`. **Left:** the invitation also reaches the person only as a card (and the bell, from Recruit); no email until 3.15.

## Step 3c built (2026-11-14): purchase orders and insurance claims follow the budget

Migration `20261114000300`. The two kinds of `production_records` that are money (`purchaseOrders`: vendor and amount; `claims`: incident and amount) were read by the whole crew and written by anyone who can shape the project, while the budget itself is not. Now they are read with `budget.read` and added, edited and removed with `budget.write`; every other kind is as before, and the owner holds both. The two views say so instead of looking empty (hidden: "held by the people who run the money"; read-only: no form, no delete, the status locked). Persona test `tests/integration/money-records.test.ts` (5), unit tests in `settingsViews.test.tsx`, browser `e2e/role-scoped-money.spec.ts` (a second test). `production-records.test.ts` had Jordan, a production designer, adding a claim: that is the old behaviour, so the owner adds it now. **Left in 3c's area:** `gear`, `permits` and `wraps` can carry a cost in a free text field; they are department tools, not money, and stay open to crew.

## Step 4 built (2026-11-14): the invite sentence and a role on Your day

No migration: the capability catalogue and each craft's template are already readable by everyone, so the interface can say what a role holds. `describeRole` (`lib/roles/core.ts`, pure) turns a craft, an access level and a capability set into two sentences ("Production accountant: You can add to and edit the project's tools, and run the budget and run paperwork. You cannot see casting submissions."); a view-only member is told they can read and not change; the three sensitive areas (budget, casting, paperwork) are always said, as can or cannot, and a role that only reads the budget is told it cannot edit it. **Where it shows:** Studio › Cast & crew › Recruit, live under the access choice, so the owner sees what they are about to grant (`RoleSentence`); on the invitation card on Community › Your day, so the person reads the same sentence before accepting; and a new **Your role** card on Your day, one row per project you are crew on (not the ones you run), with the sentence from the database's own answer (`my_capabilities`, which includes the owner's per-person changes and extra crafts) and shortcuts to only the tools the role holds (`toolsFor`: Schedule, Money, Cast & crew, Paperwork; never a door that says no). Tests: unit `lib/roles/core.test.ts` (`describeRole`, `toolsFor`), browser `e2e/crew-invitations.spec.ts` (the sentence on the invitation, the Your role card after accepting) and `e2e/crew-craft.spec.ts` (the Recruit sentence changes with the access choice). **Left of step 4:** the plan's fuller "role-shaped Today" (my scenes, my tasks, what I owe per role) beyond the role card and shortcuts; a role's sentence says nothing about the script or schedule, because every confirmed member reads those.

## Step 5 built (2026-11-15): why-denied, and asking the owner

Migration `20261115000100`. Step 3 made roles hold back the budget, casting decisions and paperwork, and the screens said so ("held by the people who run the money. Ask the project owner"): a dead end, because the button to ask did not exist. `request_capability(project, capability)` (definer, on the allowlist) notifies the project's owner with who asked, in which craft and for what, and links to Cast & crew, where the owner already switches a person's rights: it grants nothing, adds no table, and is one open request per person and permission (asking again while the first is unread does nothing, so it cannot flood the owner); it does nothing for the owner or for a permission already held, and refuses an outsider, an invitee, an unknown permission and a signed-out caller. The interface has one component, `NeedsCapability` (`lead` sentence, then "It needs “See the budget”." in the catalogue's own words, then **Ask the owner**), now used wherever a role is refused: the hub's budget panel, Studio › Money (hidden and read-only), purchase orders, insurance claims, paperwork and the casting board. Persona test `tests/integration/request-capability.test.ts` (7); unit tests for the component and `requestCapability`; browser `e2e/role-scoped-money.spec.ts` (the owner is told who asked and for what). **Left:** the owner's notification links to the crew card but does not open the person's rights list or grant in one click (S: a "Grant" action on the notification); a refused write elsewhere (a save the database refuses) still says only that it was refused (`useSettingsList`'s message), and could name the permission the same way.

## Step 6 built (2026-11-15): view as a role, a suite per craft, and the audit that asked for it

No migration. The owner's question on 2026-11-15 ("make sure each role's full suite is built and their tools are well made and interconnected") widened this step from "view as a role" to the suites themselves; the audit is [2026-11-15-role-suites-audit.md](2026-11-15-role-suites-audit.md). **View as a role:** the owner's switch (Me, Crew, Outsider) gains a craft and an access level while previewing as Crew (`setViewAsRole` / `useViewAsRole`, kept for the tab), and `useMyCapabilities` answers for that role, so every screen that follows a person's capabilities (Money, purchase orders, claims, paperwork, the casting board, the hub's budget panel) shows what that role sees; the banner says what the role can and cannot do. Honest as the rest of "view as": the interface only, the database still treats the owner as the owner. **A suite per craft** (`lib/roles/toolkit.ts`): for each of the 58 crafts, the ordered Production tools it works in, a department fallback for crafts an admin adds, a home for roles outside the Studio (the crew call page, the client review), and the gaps its canonical job still has. The Production tab opens with a **Your tools** row for a person with a craft (and for the previewed role, where it also lists what that role still lacks); the *Your role* card on Your day uses the same suites (it replaces the four fixed shortcuts); tool names have one source (`PRODUCTION_VIEW_LABELS`). **The interconnection check** (`tests/integration/role-toolkits.test.ts`) reads the real catalogue and templates and fails when a craft holds a permission whose tool is not in its suite, when a craft has nowhere to work, or when a toolkit names a craft that does not exist; on its first run it found ten roles with a permission and no tool (Producer, Line producer and Production manager on the breakdown and locations; the Coordinator on locations; the Director on casting; the Location manager and Music supervisor on paperwork), all fixed. Tests: unit `toolkit.test.ts` (6), `viewAs.test.ts` (role store), `core.test.ts`; integration `role-toolkits.test.ts` (3); browser `e2e/view-as-role.spec.ts` (preview as an accountant, a casting director and a gaffer: each role's suite, screens and gaps) and the existing `e2e/view-as.spec.ts`. **Left:** the audit's ranked gaps (BACKLOG 3.51); per-role browser specs as real crew (the money spec covers three crafts; the rest are covered by the preview spec and the integration check); step 7 (credits per role after wrap).


## Step 7 built (2026-11-15): credits for every craft held

Credits were already derived from the work (the creator, confirmed crew, the cast), so they already survive wrap and follow the person to their page and press kits. What was missing: a person who holds several crafts on one production (`project_crew_crafts`, step 2) was credited only under the primary one. Migration `20261115000200` makes the three derivations (`get_person_credits`, `get_press_kit`, `get_portfolio_page`) add one crew credit per extra craft, confirmed members only, never repeating the primary craft. Privacy is unchanged (public projects, or access through `can_access_project`). Persona test `credits-every-craft.test.ts`.
