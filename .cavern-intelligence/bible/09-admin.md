# 9 · Admin

`/admin/*` — running the platform. **How to get in** (2026-11-15): sign in as an admin and use **Settings › Admin › Open admin**, the search (Ctrl/⌘ K › "Open Admin"), or go to `/admin`; none of these is shown to anyone else, and the server turns a non-admin away from every `/admin/*` page. An admin makes another admin from `/admin/users` (never themselves; the Remove button on your own row is disabled, because the database refuses it). One shell frames every screen (Wave 4, 2026-12-11): `app/(suite)/admin/layout.tsx` guards the area once (`ProtectedPage require="admin"`) and `components/admin/AdminShell.tsx` owns the container, the Admin header with its quiet way back to the community, the one tab row linking all thirteen screens (Overview · Users · Reports · Support · Errors · Hub posts · Analytics · Audit log · Crafts · Formats · Brief questions · Channels · Path), and each screen's single h1; pages keep only their lede and their work. The island offers the eight most used. Gated twice: `proxy.ts` checks a real
session and `profiles.is_admin` on the server (non-admins go to `/`), and
every admin read goes through a function or policy that checks
`internal.caller_is_admin()`.

## Screens

| | Desktop | Phone |
|---|---|---|
| `/admin` | <img src="screens/admin--desktop.webp" width="420"> | <img src="screens/admin--phone.webp" width="140"> |
| `/admin/users` | <img src="screens/admin-users--desktop.webp" width="420"> | <img src="screens/admin-users--phone.webp" width="140"> |
| `/admin/analytics` | <img src="screens/admin-analytics--desktop.webp" width="420"> | <img src="screens/admin-analytics--phone.webp" width="140"> |
| `/admin/crafts` | the list of film crafts people pick from (profiles, jobs, crew): add one (name, department, colour, above/below the line), remove one (confirmed). Everyone reads it; only an admin writes (RLS) | `crafts` |
| `/admin/reports` | what people flagged (messages, jobs, profiles, portfolio pieces, media items), newest first, open / resolved / dismissed, who reported and why, a link to the job or profile; close each as resolved or dismissed; a reported job can be closed from the queue (`admin_close_job`), and a reported message read and hidden or brought back (`admin_reported_message`, `admin_hide_message`) — both recorded in the audit log. A reported portfolio piece (linked while public or link-only) or media item (its external link only) is named (`admin_reported_item`); its author can be suspended, hiding these two is not built. An admin reads only messages, pieces and items that were reported. Anyone signed in can file a report (the flag on a message, a job, a profile, a piece's share page, a media item in the Studio); only an admin reads them all | `reports` |
| `/admin/channel-presets` | the channels the Lounge suggests to a production by phase: add one (name, type, who sees it, who posts, phase, topic, why), remove one (confirmed); channels already made from it stay. Everyone reads; only an admin writes (RLS) | `channel_presets` |
| `/admin/departments` | which departments write which production record: add or remove a department per record type, or for every type (removal confirmed). The database's write rule reads it. Everyone reads; only an admin writes (RLS) | `production_record_departments` |
| `/admin/budget-templates` | the starting budgets the Budget offers: add, edit (name, description, up to 60 lines) and remove (confirmed); budgets already started keep their lines. Signed-in people read; only an admin writes (RLS) | `budget_templates` |
| `/admin/formats` | the kinds of project people can start: add one (name, one line, icon, the script format it opens, what its phases are called, which it skips, the milestones that do not apply, where the client signs off, whether it has phases at all), edit one after it is made (its name stays, projects point at it), remove one (confirmed); projects already made keep their format. A project can also carry companion formats (`settings.packs`, `lib/os/packs.ts`). Everyone reads; only an admin writes (RLS) | `project_formats` |
| `/admin/brief-questions` | the questions every project's brief asks: add one (words, hint, phase, choices or a number range), remove one (confirmed, the confirm says how many projects' answers go with it, and an audit-log entry records it); edit a question's words, hint and phase; rename, add and remove its options (removing one that projects chose is confirmed with the count and clears those answers); move it up or down inside its phase (buttons, so the keyboard works); set what each choice implies (roles, breakdown categories, channels, pages per day), how a script shows it (words, a young character, night exteriors) and when the question is asked (formats, an earlier answer), all checked in words before saving. Everyone reads; only an admin writes (RLS) | `brief_questions`, `project_brief` |
| `/admin/errors` | <img src="screens/admin-errors--desktop.webp" width="420"> | <img src="screens/admin-errors--phone.webp" width="140"> |
| `/admin/audit-logs` | <img src="screens/admin-audit-logs--desktop.webp" width="420"> | <img src="screens/admin-audit-logs--phone.webp" width="140"> |

## Pages

| Page | What | Data |
|---|---|---|
| `/admin` | totals (users, projects, scripts, jobs) and links to the rest | `get_platform_stats` |
| `/admin/users` | every account: username, email, joined, admin, suspended; grant or remove admin (never your own; never the last admin); **suspend** or lift a suspension on anyone who is not an admin (no sign-in, sessions ended, nothing deleted; a suspended person sees "This account has been suspended") | `admin_list_users`, `set_user_admin` |
| `/admin/analytics` | users, projects, completed, scripts, jobs, average project duration, completion rate, sign-ups over a period | `admin_platform_analytics(since)` |
| `/admin/errors` | what broke for people, grouped by message and page, newest first, with counts; clear a group once it's fixed (confirm) | `client_errors` (30 days) |
| `/admin/audit-logs` | actions by person and time, search, filter by action, 50 a page; logins (1 h), actions (24 h), projects created (24 h); **Export page** (the rows shown, CSV) and **Export all matches** (every log the action filter and the search match, across all pages: the filters run in the database, read in batches of 1000 until one comes back empty, repeats dropped by id; CSV with quotes escaped and formula cells defused — `lib/audit/export.ts`) | `audit_logs` |

## Rules

- Admin rights change only through `set_user_admin()` (`profiles_guard`
  refuses anything else).
- Admins run community Lounge channels and edit the catalogues — crafts,
  project formats, brief questions, channel presets — which are admin-write
  tables.

## Known gaps

- Every catalogue has an admin screen (`/admin/crafts`, `/admin/channel-presets`,
  `/admin/formats`, `/admin/brief-questions`, `/admin/departments`, `/admin/budget-templates`). Brief questions are edited in place
  (words, order, implies, detect, ask_when; `20261116000400`), and so are its options and phase: rename an option, add one, remove one (the confirm says how many projects' answers it clears, and the database clears them in the same step and logs it), move a question to another phase (it goes to the end of it); `20261116000500`. The kind of a question that has answers cannot change (a trigger refuses it, and an answered option cannot be dropped by a plain edit). Left: changing the kind of a question nobody has answered (3.14).
- Moderation: reports are filed and settled in `/admin/reports`; an admin can close a reported job, read and hide a reported message, and suspend an account from `/admin/users` (each recorded in the audit log). Settling one (resolved or dismissed) tells the reporter in-app, naming only the kind of thing (`internal.reports_notify_outcome`, `20261115000700`). Left: hiding a reported piece or media item (3.14).
- The audit log's on-screen search narrows only the page loaded (50 rows);
  "Export all matches" searches the whole log in the database. Moving the
  on-screen search into the query (`lib/audit/export.ts` has the filters) is
  BACKLOG 3.14.
- No usage view (storage, egress, Realtime) — the Supabase dashboard is the
  only place (and its grace-period banner is open: STATE).
- Stack traces in the error log are redacted (built 2026-11-15). `redactStack` (`lib/errors/redactStack.ts`) runs before a report is sent and `report_client_error` (migration `20261115000600`) runs the same rules with `regexp_replace`, so a direct caller is redacted too: origins become `[origin]`, paths are cut to `/file:line:col`, query strings go, JWTs, long hex or base64 runs become `[token]`, emails `[email]`. `/admin/errors` redacts what it shows, which also covers rows stored before the migration. Rows already in the table are not rewritten (they age out in 30 days). The message, path and digest fields are not redacted.
