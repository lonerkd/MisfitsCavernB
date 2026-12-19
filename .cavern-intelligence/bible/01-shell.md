# 1 · Shell and navigation

The frame every signed-in page sits in: how people move between tools, find
things, get told things and change how the suite looks. Engineering detail:
[`routing-and-surface.md`](../routing-and-surface.md) §4.

## Purpose

One suite, not a row of apps. Wherever someone is, the same chrome tells them
where they are, what this page can do, and where they usually go next — and
it gets out of the way when they're writing.

## Screens

| | Desktop | Phone |
|---|---|---|
| Split screen | <img src="screens/split--desktop.webp" width="420"> | <img src="screens/split--phone.webp" width="140"> |
| Island at rest (foot of any page) / tab bar | <img src="screens/projects--desktop.webp" width="420"> | <img src="screens/projects--phone.webp" width="140"> |

## Parts

**Mounted once** (`app/layout.tsx` → `components/shell/ClientShell.tsx`): providers
`Toast → Confirm → OS → Presence → Pill → Spotify`; then `CustomCursor`,
`CommandPalette`, `ShortcutsOverlay`, `ThemeInitializer`, the island
(`EcosystemTaskbar`, with `NotificationBell`), `MobileTabBar`,
`ServiceWorkerRegister`, `ErrorReporter`, and Pocket's `OutboxFlusher`,
`PlaceTracker`, `ContinueOffer`.

### The island (desktop and tablet)

One floating surface at the foot of the screen
(`components/shell/EcosystemTaskbar.tsx`, `lib/island/*`). Its **mode** is a pure
function (`lib/island/mode.ts`, unit-tested) and is on `nav[data-island]`:

| State | When | Shows |
|---|---|---|
| `rest` | nothing happening | a pill: where you are + the page's lead number |
| `context` | pointer over a page zone that registered controls (`usePillZone`) | that zone's controls |
| `live` | something was `emit()`ted (saved, synced, someone joined) | the event, briefly |
| `open` | pointer/focus on it, a menu open, or pinned by a press | the suite strip (apps), the page's numbers and brain next-up jumps |
| `caps` | Caps Lock on, or the hold key (Ctrl by default) held on its own and let go (`lib/island/layerHold.ts`; Settings › Island picks the key or turns it off, and can give Caps Lock back to capitals) | the open deck (Tab project, Q–P every suite app, 1–9 the hovered/selected thing's controls by verb grammar, `0` the Map, `~` search, split, `Z` undo, Esc) |
| `dot` | typing in a field | a dot — out of the way |

**The island switches, workflows control** (owner, 2026-12-11): a page
describes itself with `usePillStage(descriptor)` — title, ambient fields and
switching **jumps** (the brain's go-fix-this) only; the type refuses direct
controls (`toggles`/`actions` are `never` on a stage, and a coverage ratchet
test keeps it so). Direct controls live in their workflow (editor header,
chat header, page headers). Only a hovered thing (`usePillZone`) may publish
contextual controls, on the 1–9 verb grammar (1 create, 2 open, 3 edit, 4 note, 5 people, 6 share, 7 view, 8 live, 9 more; Shift+1–9 overflow; selection beats hover beats the page, and the deck names and outlines the target). The Caps layer is one registry, `lib/island/keymap.ts` (owner, 2026-12-12): Tab is the project, Q–P are Home/Write/Library/Prep/Shoot/Post/Release/Office/Lounge/Portfolio, and every layer (Shift, Tab, Ctrl, Alt, disc, sync, island) and page context is mapped in `lib/island/keymap-census.ts` with a live/mapped status (kept out of the shell bundle). Bindings rebind per device in Settings › Appearance (presets, swaps, conflict refusal). **Selecting a thing, one model for every input (owner, 2026-12-19):** hover (mouse) or focus (keyboard) previews it; a click, Enter or tap uses it and selects it; holding still on it selects it without using it (touch and pen 480 ms, a mouse 700 ms with its ring from 200 ms; the device ticks where it can: `navigator.vibrate`, or a hidden iOS switch on iPhone, `lib/os/haptic.ts`). A held selection keeps the island's context controls up until it is let go. Moving from a hovered or focused thing straight to the island (within 900 ms) takes it along (`adoptLinger`). Let go with Esc, a click or tap on empty page, or the × on the island; selecting another thing takes the outline off the first, and a selected thing that leaves the page takes its controls with it. A page that doesn't publish
still gets a name from `lib/island/routes.ts`; tool switching is the Map
(Caps+0). See `island-coverage.md` (generated). Size is per device (Settings › Island size). It
overlays the page; `--taskbar-height` is its resting footprint only.
**Back** (the chevron) returns to the page you were just on (`lib/island/back.ts`,
unit-tested): history steps over query-only changes (a Studio tab is the same
page), and it climbs to the logical parent only when no earlier in-app page
exists (fresh load, another site, sign-in). Menus that open upward (projects,
notifications, audio) are capped to the room above the island
(`--island-room`) and scroll inside. The icon row never wraps: buttons tighten
under 1100px and the Front page icon steps aside under 900px.

### The island on a phone (≤760px)

`components/mobile/MobileTabBar.tsx` (the file keeps its old name): **one pill at the foot** — the project (with its colour), the page, and an unread count — and **Capture** beside it, one tap. The pill opens the **Everything** sheet: Today · Projects · Lounge first (the Lounge with its unread badge), then the brain's next-up jumps under "Next up" when the page publishes them, search, every tool, and the project to work on. It replaced a five-tab bar. Hidden on the editor, split, auth and public pages; slides away while a field has focus.

### Command palette (search)

`components/shell/CommandPalette.tsx`. **Opened from the Caps Lock deck with `~`** (the physical backquote key; E is Library on the app row, no alias; a page's own find lives in its workflow), from the island's search button, the phone's Everything sheet or Today's search button. Navigation and actions filtered as you type,
and `search_suite` results grouped by kind, the open project's first (project, script incl. its text, a project's things,
scene, character, media, location, document, task, post note, job, person),
each opening where it lives. **Drop on canvas:** a result that is one of the open project's things (scene, place, task, paperwork, a project item) or Library items
has a **To board** button (or Shift + Enter on it): the project's boards are listed (the last one dropped on first,
folded branches left out, and a way to make a new one), and picking one puts the result on that board and opens it
(`lib/search/to-board.ts`, `placeOnBoard` in `lib/studio/canvas-api.ts`; Esc steps back to the results). `?` opens the shortcuts overlay
(`ShortcutsOverlay.tsx`: global, island, editor, plot board).

### Split screen (`/split`)

Any two surfaces side by side in same-origin frames (`lib/split/*`,
`components/split/PaneShell.tsx`). Panes hide the suite chrome (`useInPane`)
and talk through the split page (`postToSplit` / `useSplitMessages`): the
script's caret scene drives the Studio pane; "In script" on a cut note jumps
the other pane. Open with Ctrl/⌘+\\, the island or ⌘K. Framing is
same-origin only (`frame-ancestors 'self'`).

The split page carries a **slim parent island** (`components/split/SplitIsland.tsx`,
owner 2026-12-11): the Map, the project switcher and Linked as the disc —
switching verbs only. The Map acts on the **focused pane** (Enter navigates
it, Shift+Enter/Shift-click/long-press sends the place to the other pane);
picking a project re-points the focused pane at that project, keeping its
surface. Caps+0 / Caps+Tab work on the split page and relay from inside a pane
(not while typing — there letters are letters, as on the full island).
Stack/swap/close stay in the split bar; each pane keeps its own surface
picker.

### Island popovers

Notifications, Sound (the corner player) and the project switcher open above the
island one at a time: `lib/island/popover.ts` (`useIslandPopover`) announces the
opening on `window`, the others close, Escape and a press outside close it, and
Escape returns focus to the button. The Sound button is the island's shared
`.btn` in a `.slot` (a green dot while something plays).

### Notifications

`NotificationBell` in the island (and More on phones): unread count, newest
30, mark read / all read, delete; each has a site-relative `link` (call
sheets → `/call/[id]`, Lounge → `?channel=`/`?dm=`, jobs). Types are
switched off per account in Settings (`profiles.notification_prefs`:
replies, jobs, product, leak check). Who may notify whom: §10.

### Themes

`lib/themes/themes.ts`: **Cavern** (house: vanilla on night ink, sinopia red),
Terminal, Blueprint, Mono, Paper, Editorial, Glass, Neon, Slate, Lagoon,
Forest, Vampire, System, or Custom (background + accent; contrast is computed
so text stays AA). Stored per account (`ui_prefs.theme`), applied before
paint by `ThemeInitializer`. `e2e/themes.spec.ts` checks contrast.

### Pocket (the suite in your pocket)

`components/mobile/Capture.tsx`, `Continue.tsx`, `lib/pocket/*`:
- **Capture** (tab bar centre, `/today?capture=1`, the home-screen shortcut,
  the phone share sheet via the manifest's `share_target`): a photo, clip,
  voice memo, note or link into a project's library. Kept on the device
  (IndexedDB outbox) until it's sent; `OutboxFlusher` sends when online.
- **Continue**: `PlaceTracker` saves the last resumable place per device kind
  (`ui_prefs.places`); the other device offers "pick up where you left off".

### The custom cursor

Adaptive cursor on mouse/trackpad (off on touch, off in Settings, off with
reduced motion).

## States

- **Signed out**: no island, no tab bar; landing shows `Navigation` instead.
- **Chrome-less routes**: editor (full-screen writing; island goes to `dot`
  while typing), split, auth, public share pages, legal pages.
- **In a split pane**: no chrome at all; the split page owns it.
- **Reduced motion**: every animation collapses (`MotionPreference`).

## Rules

- Feedback is `useToast()`, confirmation is `useConfirm()` — never native
  dialogs.
- Layers: island 9999 < tab bar 10000 < dialogs `--z-modal` 99990 < toast <
  confirm < cursor < palette 100000. A dialog inside a stacking context is
  portalled to `document.body`.
- A new page adds an entry to `lib/island/routes.ts` (or publishes
  `usePillStage`), so the island is never blank.

## Known gaps

- iPhone install works as a home-screen web app with the R13 icons (180 px
  touch icon, 192/512 and maskable manifest icons) but lacks splash screens,
  Add to Home Screen coaching and push (BACKLOG 3.13; iOS ignores
  `share_target` and manifest shortcuts).
