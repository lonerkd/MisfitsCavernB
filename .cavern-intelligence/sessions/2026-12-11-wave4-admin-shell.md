# Design Wave 4, slice 1: the Admin shell (2026-12-11)

Slice 1 of Wave 4 (backlog 3.65, old-SaaS migration): all thirteen admin
screens now sit in one shell instead of framing themselves two different
ways (four fixed-header pages with tracked-caps tab rows, eight back-link
pages, one bare header).

What changed:

- **The shell** (`components/admin/AdminShell.tsx` + token-only CSS module):
  one `--w-content` container (16px sides on a phone), a sentence-case
  "Admin" header with a quiet "Back to community" link, ONE tab row of
  thirteen `Chip href` tabs (Overview · Users · Reports · Support · Errors ·
  Hub posts · Analytics · Audit log · Crafts · Formats · Brief questions ·
  Channels · Path) that scrolls sideways with no scrollbar, the current tab
  selected from `usePathname`, and the screen's single h1 (`--display-4`,
  800, sentence case) from the route→title table — the heading each screen
  has always opened with ("Admin panel", "User management", "Audit logs",
  "Project formats", "Channel suggestions", "The Path's rules", …), so the
  e2e heading regexes hold unchanged.
- **The layout guards once** (`app/(suite)/admin/layout.tsx`):
  `ProtectedPage require="admin"` + `AdminShell`. Every page lost its own
  guard, wrapper, fixed header, back link, tab row and h1; pages keep only
  their lede (the four old-generation pages gained one) and their work. The
  error boundary now renders inside the shell as a plain message with
  Button actions, not a second full screen with its own h1.
- **Old-generation extras out**: the dashboard's "ADMIN FEATURES" `--info`
  box and the users `--info` count box are deleted; the users role badge is
  a neutral `Chip` (Admin/User in words); `#ff9500` is `--warn`; dashboard
  queue cards and platform totals are `Card` (whole-card links where they
  act), quick actions are `Button`s. Analytics' time range is `Chip`s, its
  `--info` note is plain muted text; audit export controls moved out of the
  dead fixed header into the page as quiet Buttons (Export page / Export
  all matches), pagination is Buttons, `--info` tints are neutral ink.
  Tracked capitals are gone from the admin area (table headers, section
  titles, phase headings are sentence case).
- **Labelled destructive actions**: users' Shield/Ban icon buttons are
  Buttons that say Make admin / Remove admin / Suspend / Lift suspension;
  the trash icons in hub, formats, crafts, channel-presets and
  BriefQuestionRow are danger Buttons that say Delete / Remove. Logic and
  confirms untouched.
- **Guards against drift**: `lib/island/admin-links.test.ts` now enumerates
  the screen directories against the shell's tabs and titles and pins the
  layout-guard/no-page-h1 rule; `AdminShell.test.tsx` pins tab order,
  titles, single h1 and current-tab marking; `/admin/path` joined the e2e
  admin-sweep SCREENS (it was the one screen the sweep never opened).
- Census shrinks only (literal colours 270 → 269, off-scale spacing
  879 → 863, raw buttons 1026 → 1014, icon declarations 1127 → 1115,
  suppressions 770 → 764); lint baseline pruned (6 unused-var suppressions
  gone). Bible admin chapter and inventory regenerated — admin pages no
  longer drag the whole `os` graph into their import counts. Backlog 3.65
  records the slice; sync-intel run.

Out of scope, untouched: row-editor raw controls, the users table shape,
Profile/Crew/Settings, Lounge identity, mobile-audit admin entries.

Verified: typecheck (app + e2e) clean; lint 0 errors (6 pre-existing
warnings, ratchet pruned); targeted tests green (AdminShell, admin-links,
BriefQuestionRow, reports page — 23 passed); full unit suite 5070 passed, 27 skipped (645 files passed, 2 skipped); production build clean with all thirteen admin routes static, and all 58 pages within budget after `/welcome` 407 → 408 (measured 407.4; shared-chunk weight from Chip/Card/Button adoption across admin — every admin page itself is inside its line, most by ~10 kB).

Not verified: no local stack/browser in this session, so the admin-sweep
e2e (now including /admin/path) is written but not run here, and there has
been no by-eye pass on a phone — the tab row's sideways scroll, the shell
stacked under the island/taskbar, and the labelled buttons inside the
crafts pill row and users table all want the preview eyeball. CI's
local-stack run and the preview are the judge for those.
