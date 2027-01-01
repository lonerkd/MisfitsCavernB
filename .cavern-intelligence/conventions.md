# Conventions — The Cavern

> Direction, rulings and the build queue: [CANON.md](CANON.md). This file is the reference for how its system works.

The patterns that are usually implicit / inline in the code. Follow these so new
work is indistinguishable from existing work. When in doubt, read a sibling file
in the same module first.

---

## 1. Data access — always through `lib/supabase/*.ts`

Components and pages don't call `supabase.from(...)` — add the query to the
table's typed access module. Lint enforces it (`eslint.config.mjs`,
`DATA_THROUGH_LIB`; the auth callback is the one exception left, BACKLOG 3.2).
Auth, Realtime channels and Storage stay on the client. The Studio's tables go
through `lib/studio` (`createStudioApi`). The modules:

```
lib/supabase/
  client.ts          ← createBrowserClient<Database> (cookie-backed @supabase/ssr)
  database.types.ts  ← GENERATED. regen via Supabase MCP generate_typescript_types
  projects.ts project-hub.ts crew-management.ts scripts.ts channels.ts
  messages.ts jobs.ts profiles.ts portfolio.ts campaigns.ts audio.ts media.ts
  today.ts client-errors.ts notifications.ts activity.ts audit.ts stats.ts
  annotations.ts progress.ts public.ts
  withTimeout.ts
```

A function throws on a failed query; the caller decides what the person sees
(a toast, an error line, or — for something optional — a comment saying what
happens without it). Never turn a failed lookup into "none": the editor and
the pitch board each created a duplicate that way.

Rules:
- Add a new query as an exported function in the matching module, typed against
  `Database` — no `any`, no untyped `.from()`.
- Wrap network calls that can hang with `withTimeout()`.
- Surface every failure via `useToast()` — a silent `catch` that swallows an
  error is a bug (this class of defect has shipped before; see STATE.md history).
- After any schema change, **regenerate** `database.types.ts` and let TypeScript
  find the drift. Generated types have caught real column-drift bugs repeatedly.
- Validate every untrusted boundary with **zod** (`lib/validation/`): API route
  bodies and query params, and auth/forms. Never hand-roll `typeof` checks or
  one-off regex validators — add a schema, derive its type with `z.infer`, and
  use the `parseJsonBody()` / `firstIssue()` helpers so every route returns the
  same shape of error. Schemas live in one file so the client and the route
  cannot disagree about what is valid.

---

## 2. Client vs. server

- Browser client: `lib/supabase/client.ts` → `createBrowserClient<Database>`.
  Cookie-backed, so the session is readable in middleware.
- Server (route handlers / middleware): `createServerClient` with the cookie
  adapter (see `proxy.ts`).
- **Service-role** client: server-only, lazily constructed, guarded against a
  missing key. Never import it into anything that ships to the browser. Only
  `NEXT_PUBLIC_*` vars are safe client-side.

---

## 3. Feedback & confirmation (non-negotiable)

- All notifications: `useToast()` / `<Toast />`.
- All confirmations: `useConfirm()` from `components/ui/Confirm.tsx`.
- **Never** `alert()`, `confirm()`, or `window.*` dialogs. There are zero
  exceptions — a native dialog breaks the cohesive-system rule.

---

**Undo (BACKLOG 3.60, closed 2026-12-24).** A control that takes away something a person made offers Ctrl/⌘ Z: `undoableDelete`
(`lib/os/undo-rows.ts`) for rows, `pushUndo` with `undoOrigin()` taken before the first await for anything else, and an inverse that
refuses rather than overwrites. Left out on purpose, each because it cannot honestly be taken back:

- an issued call sheet (it was sent); deleting an account;
- a resolved post note and paperwork with a signing request (their insert policies refuse a re-insert);
- withdrawing a tape or credit request (the other side was told);
- admin removes that change what everyone sees (brief questions and options, hub posts, catalogues, the error log) and deleting a
  Lounge channel (its messages are other people's);
- discarding an unsent phone capture (it exists only on the device): it asks first instead;
- editing a value rather than deleting a thing (a shot's tag, a paper edit's order, a custom field's definition), dismissing a
  notification, and removing this device's offline copy.


## 4. Preferences & caching

- **Account-level** prefs (notification toggles, leak-check, etc.) →
  Postgres `profiles.notification_prefs` (JSONB).
- **Device-level** only (cursor style, reduce-motion, offline
  script cache) → `localStorage` / IndexedDB. Namespace per project where it
  matters (e.g. ScriptOS active-script pointer) so state can't cross projects.

**The test (owner, 2026-12-12: "things should sync across all devices"):** a
choice a person makes about how they work follows them, so it lives on the
account; only what is about this screen or this machine stays on the device.

| Where | What (checked 2026-12-12) |
|---|---|
| Account (`profiles.ui_prefs`, via `set_my_ui_prefs`) | tools shown, intros read, suggestions waved off, the guide profile and guidance on/off and muted projects, the theme, last places, the island's states, the editor's breakdown mode, the tool kept beside each project, answered "Two panes" offers, the phase each project was last seen in |
| With the script (`script_metadata`, every member) | the title page, the character bible, character warnings dismissed as on purpose, a personal script's scene notes, colours and read times (a project script keeps those in `scenes`) |
| Device only | cursor and its look, reduce motion, film grain, the island's size and its split button (each depends on the screen), split-screen layout, the Lounge rail and welcome, install hints, the continue offer, offline caches and queues, recent commands and tools, the open project and script, world-page dismissals |

An account or script value that each device also copies for its first paint
keeps the device copy in step: the account wins once it answers, and a device
holding something the account never had gives it to the account
(`lib/os/account-prefs.ts` with `components/shell/AccountPrefsSync.tsx`;
`lib/scriptos/script-shared.ts` for the script). A failed save says so once and
keeps the device copy. A new key in `ui_prefs` needs its branch in
`set_my_ui_prefs` (it refuses any key it does not know).

---

## 5. Permissions

- Server/DB truth: RLS + `internal.*` SECURITY DEFINER helpers
  (`is_project_creator`, `is_project_member`, `can_access_script`,
  `can_view/post/manage_channel`). See `database-and-security.md`.
- Client side (for hiding what RLS would refuse, never for security): the
  page's own `isOwner`, `useCanShape(projectId)` (owner, lead, contributor —
  mirrors `internal.can_shape_project`). Gate
  destructive controls on these so they don't render enabled and then fail
  at RLS. A whole page that's admin-only or sign-in-only wraps itself in
  `ProtectedPage require="admin" | "signed-in"` (`lib/os/guards.tsx`). There
  is no role or permission list in the client — don't add one.

---

## 6. TypeScript & styling

- No `any`, no `@ts-ignore`. `tsconfig` is `strict: true` — `npm run build`
  fails on type errors, so fix the type rather than silencing it.
- Tailwind utilities + CSS custom properties from `app/globals.css`. Reuse
  existing classes (`.btn-primary`, `.card`, `.glass`, film-grain/chrome
  aesthetic) before writing new CSS. Full rubric: `design-tokens.md`.
- Prefer `next/image` over `<img>` (lint warns on `<img>`); always set `alt`.
- Realtime UI (co-editing, typing, voice) must be tested with **two**
  simultaneous sessions.

---

## 6a. Printing and PDFs — one kit (`lib/print/`)

Everything the suite prints or saves as a PDF goes through the print kit (owner, 2026-11-08: almost every tool should export as "an intuitive, gorgeous file"). A tool builds a `PrintDoc` (kind, title, subtitle, meta strip, then blocks: section, text, facts, table, list, tags, note, columns, image, pageBreak) and calls `printDocument(doc)` (`lib/print/print.ts`: a hidden frame and the browser's print dialog, so a pop-up blocker cannot stop it; "Save as PDF" there makes the file). The kit (`lib/print/kit.ts`, pure, tested) owns the look: one type system, a header with the project accent, tables whose header row repeats and whose rows never split (a table's optional `title` sits in that header, so a day's banner or a list's heading repeats on every page it continues onto), sections that stay with their heading, the footer and "Page n of N" in the page margin, Letter or A4, portrait or landscape. A page that must keep its own look (the sides' typewriter pages, the mood boards' image layout) still prints through `printHtmlString`, the same frame runner. Never write a new `window.open` + inline-style print page; describe the content and let the kit lay it out. Everything typed by a person is escaped; the accent must be `#rrggbb`; images only from https. **Project branding (2026-11-15):** a tool passes the project's `accent` and, when the project has one, `logo` (https); the kit colours headings, the header rule and the table rules with the accent and shows the logo small at the top left beside the title; with neither, the output is exactly the house look (a snapshot test holds it). `projects.logo_url` holds it (https only, owner-set, `20261116000000`); the portfolio one-sheet uses the person's own picture as its mark. **A known browser limit:** the footer and "Page n of N" are CSS page-margin boxes, which Chromium prints and Safari and Firefox leave out; the rest of the page prints the same in all three, so nothing is built around it. **CSV comes with it:** `PrintButton` (and the record tools' button) also saves the document's tables as a `.csv` (`lib/print/csv.ts`: header and rows of every table, totals row, CRLF, a byte-order mark for Excel, and a leading apostrophe on any typed value a spreadsheet would run as a formula), so a tool that prints through the kit gets a spreadsheet for free. The portfolio one-sheet (`lib/portfolio/one-sheet.ts`) is the reference use. No tool builds its own print HTML any more (3.45 closed 2027-01-01); the crew's call page (`app/(suite)/call/[id]`) prints the page itself on purpose, because it is what crew see on a phone.

## 7. Verify before claiming

Every change: `npx tsc --noEmit && npm run lint && npm run test && npm run build`.
DB/RLS changes: persona-simulated SQL for **all three** directions —
Sam ✅ (owner), Jordan ✅ (scoped crew), Riley ❌ (outsider; any leak is P0).
The `verify` skill can drive this end-to-end.

---

## 8. Migrations

- `supabase/migrations/` is the source of truth; follow the workflow in
  `database-and-security.md` §3. Production only ever receives migration files
  that are already merged — never ad-hoc SQL.
- Never drop columns / alter definer-fn signatures / truncate on prod without
  explicit consent and a tested rollback path.
- A table with an `updated_at` that signed-in people can update gets the
  `BEFORE UPDATE` trigger `public.update_updated_at()` in the same migration:
  the offline queue's stale guard compares against it, and
  `tests/integration/updated-at-triggers.test.ts` fails without it.

---

## 9. Git & PR

- Never commit to `main` (deny-blocked). Feature work → `claude/*` branch → PR.
- Commit code **and** its `.cavern-intelligence/` doc updates together.
- Run `npm run sync-intel` and update `STATE.md` before finishing.
- Don't merge until CI (Vercel build) is green.

---

## 9a. Feature flags — unfinished work stays off production

A feature that isn't ready for real users ships behind a flag in
`lib/flags.ts` (ADR 0007): `local`, `preview` (on/off) and `production`
(`'off'` · `'admins'` · `'on'`), its `routes` (path prefixes the proxy 404s
where it's off), `since` and a `note`. Use `<Flag name>` / `useFlag` to hide
its entry points. Migrations still apply everywhere; RLS guards the tables.
**Graduating:** set `production: 'on'` in a one-line PR; once it has held,
delete the flag and every `<Flag>`/`useFlag`/route entry for it.
`lib/flags.test.ts` fails on a flag fully on for more than 30 days.

## 10. State and effects (the React Compiler lint rules)

`eslint.config.mjs` runs the React Compiler rules (`react-hooks` v7) as
errors. They reject state copied around by effects; use these instead
(each has many examples in the code — `grep` the helper's name):

| You want… | Use |
|---|---|
| State to reset or follow when a value changes (a draft following its saved value, a menu closing on navigation, a selection reset on a project switch) | `useOnChange(value, fn)` (`lib/hooks/useOnChange.ts`) — adjusts state while rendering. It fires on *changes*, not on mount: start the state from the value (`useState(() => …)`), or, for something to act on once even if already there at mount (a share in the address), keep a `handled` key in state and compare. Only this component's state; another component's state, the DOM or storage writes stay in an effect. |
| A value worked out from other state or props | Derive it while rendering (`useMemo` if costly; `useDeferredValue` for heavy work on typed text, as the editor's parse does). Don't mirror it in state. |
| Data loaded for a key (project, script, filter) | `useLoad(key, load)` (`lib/hooks/useLoad.ts`): `{ data, loading, error, reload }`, stale answers dropped. Or tag the state with what it answers — `{ projectId, rows }` — and show it only when it matches; "loading" is "no answer for this key yet". |
| A loader shared by an effect and event handlers | Set state only in a promise callback (`fetchX().then(apply)`, `await query.then((r) => setRows(r))`) — never directly in the async body, which the rule reads as synchronous. |
| A value saved on this device (localStorage) | `useDeviceValue(key)` / `writeDeviceValue(key, v)` (`lib/hooks/useDeviceValue.ts`): read while rendering, every reader updates on a write. |
| The address's query string | `useSearchParam(name)` / `useLocationSearch()` (`lib/hooks/useSearchParam.ts`) — no Suspense boundary needed; null while hydrating. `useHydrated()` for "after hydration". |
| A media query | `useMediaQuery(query)` (`lib/hooks/useMediaQuery.ts`). |
| A ref holding the latest props/callback | Write it in `useLayoutEffect(() => { ref.current = value; })`, never while rendering. |
| A timer or subscription callback that reads current state | `useEffectEvent` (React 19.2+), so the effect doesn't restart on every change. |
| An effect that calls a page helper or a prop callback, but should only rerun for its key | Wrap the helper: `const open = useEffectEvent((s) => handleLoadScript(s))`, call it from the effect, list only the key. An effect event that sets state *synchronously* is still flagged by `set-state-in-effect` — keep the async body in the effect and route just the helpers through effect events (the editor's mount `init`). |
| An effect keyed on part of an object (a project's id) | Pull the parts out first — `const projectId = activeProject?.id` — and use and list those, not the object. A list that is rebuilt every render (`APPS.filter(…)`) goes in `useMemo` so it can be a dependency. |
| A per-item handler in a list | One handler that reads a `data-*` attribute, not handlers built while rendering. |

A justified exception (state that follows the rendered DOM, e.g. the Lounge
lighting a message once it's scrolled to) gets
`// eslint-disable-next-line react-hooks/set-state-in-effect -- <reason>`.
**Every disable carries a `-- reason`**; `react-hooks/exhaustive-deps` has
none left — fix the dependency with the rows above instead.

**Images**: a plain `<img>` is right for signed storage URLs (short-lived
tokens; also shown offline on set), links people paste and third-party
thumbnails — `next/image` serves only the hosts in `next.config` and would
cache a copy per signature. Each one says which with
`// eslint-disable-next-line @next/next/no-img-element -- <reason>`; a
static or first-party image uses `next/image`.

**Testing a hook**: `renderHook` from `@testing-library/react` in a
`*.test.tsx` file that starts with `// @vitest-environment jsdom` and calls
`afterEach(cleanup)` (Vitest runs without globals here). Examples:
`lib/hooks/useLoad.test.tsx` (deferred promises for stale answers),
`lib/studio/live.test.tsx` (a mocked Realtime channel).
