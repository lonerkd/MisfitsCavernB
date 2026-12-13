# 2026-12-13 — Caps remainder part 1: zone registrations

The mapped contexts get their zones. `PillZone`
(`components/island/PillZone.tsx`) wraps the thing itself — clone-child, no
wrapper box, the child's own handlers kept — and hover, keyboard focus or a
click-to-pin publishes its controls by verb slot (never a digit position).
`usePillZone` gained focus/blur (focus is hover for people who tab) and a
pinned zone's descriptor stays live as its data changes.

Registered: Home your-day (invites 1 accept/9 decline, shoot days 8 on-set/
2 call sheet, tasks 1 done/2 open, unread 5, updates 2 — Today/community
redirect here), project cards (2 open, 3 write, 9 archive), Studio section
+ tool rail in all eight sections (2 open; crew 5 already), Lounge channels
(2 open, 8 join voice) and crew (5 message), job cards (1 apply, 2 open,
9 more), my-job cards (9 close), crew directory cards (2 profile, 5
message), cast tapes (2 link, 9 withdraw), portfolio works (2 play, 6
link), profile script/project/job rows, settings sections (7 view),
welcome paths (1 choose), admin queue cards (2 open). Census
(`keymap-census.ts`) now reads live for every context except
showcase/auth/split/cavern, which carry no island keys by design.

Left, named in backlog-detail: deeper tool-internal cards (mood boards,
breakdown/schedule rows, share links, money rows); Shift+Q–P doors +
Shift+Tab script picker; disc wiring; sync beyond Z; Ctrl/Alt layers;
cheat sheet + phone long-press; account-level binding sync.

Verified: see PR (typecheck/lint/targeted tests/build/sync-intel/bible as
run). Not verified: the owner's Caps Lock feel-check over the new zones;
the e2e zone journey (`island-caps-layer`) rides the nightly local stack.
