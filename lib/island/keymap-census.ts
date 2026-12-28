/**
 * The layer + page census half of the keymap registry: every layer and
 * every page area, named, with live/mapped honesty. Kept out of
 * `keymap.ts` so the census prose never rides the shell bundle — the
 * deck only needs the live map; this file is the ledger the tests hold
 * total over the route tree.
 */

// ── Layers ────────────────────────────────────────────────────────────────

export type LayerId = 'caps' | 'shift' | 'tab' | 'ctrl' | 'alt' | 'disc' | 'sync' | 'island';

export interface LayerBinding {
  keys: string;
  does: string;
  status: 'live' | 'mapped';
}

export interface KeyLayer {
  id: LayerId;
  label: string;
  /** How a person enters the layer. */
  enteredBy: string;
  bindings: LayerBinding[];
}

const live = (keys: string, does: string): LayerBinding => ({ keys, does, status: 'live' });

export const LAYERS: readonly KeyLayer[] = [
  {
    id: 'caps', label: 'Caps Lock (base)', enteredBy: 'Caps Lock on, or hold Ctrl on its own for half a second and let go (Settings › Island can give Caps Lock back to capitals, pick another key to hold, or turn the hold off) — the deck opens with a key on every control',
    bindings: [
      live('Tab', 'Project picker (the Tab layer)'),
      live('Q–P', 'Suite apps in deck order (owner, 2026-12-13): Home leads, then Write Library Prep Shoot Post Release Office Lounge Portfolio after Map/Split'),
      live('1–9', 'Controls of the selected / hovered thing, by the verb grammar'),
      live('~', 'Search everything'),
      live('\\', 'Split screen'),
      live('0', 'The Map: switch tool or place (0 then Enter goes back)'),
      live('Z', 'Undo the last thing done in this tool'),
      live('← → · Enter', 'Move between the page’s controls and run one'),
      live('Esc', 'Put the island away until Caps Lock is next turned on (and end a held layer)'),
      live('Hold Ctrl, let go', 'The same layer without Caps Lock; tap Ctrl again or Esc to stop. Ctrl with any other key stays the ordinary shortcut'),
    ],
  },
  {
    id: 'shift', label: 'Shift (Caps held)', enteredBy: 'Shift while Caps Lock is on — the second row of the same map',
    bindings: [
      live('Shift+1–9', 'Zone controls past the ninth (overflow row)'),
      live('Shift+Q–P', 'Each app’s secondary door (Write → Scenes, Library → Mood boards, Prep → Schedule…)'),
      live('Shift+Tab', 'Script picker inside the editor (project is Tab; script is its shift)'),
    ],
  },
  {
    id: 'tab', label: 'Tab (project)', enteredBy: 'Tab on the Caps layer opens the project picker; its keys are the list’s while it is open',
    bindings: [
      live('↑ ↓ ← →', 'Move between projects'),
      live('1–9', 'Pick that project by number'),
      live('Enter', 'Open the highlighted project'),
      live('Esc', 'Close without switching'),
      live('Shift+Tab', 'Script picker (the editor identity block’s SCRIPT picker)'),
    ],
  },
  {
    id: 'ctrl', label: 'Ctrl / ⌘ chords', enteredBy: 'Ctrl (⌘ on a Mac) anywhere — the table is lib/os/chords.ts',
    bindings: [
      live('Ctrl K', 'Search everything: the command palette'),
      live('Ctrl \\', 'Split screen'),
      live('Ctrl /', 'Show the keyboard shortcuts'),
      live('Ctrl Z · Ctrl Shift Z', 'Undo / redo (a text box keeps its own history)'),
      live('Ctrl+Alt Q–P', 'Open an app without Caps Lock, for keyboards that remap Caps (plain Ctrl+Q/W/T are the browser’s and cannot be taken)'),
    ],
  },
  {
    id: 'alt', label: 'Alt (tool-local)', enteredBy: 'Alt inside a tool — the editor’s own keys today; each tool declares its own',
    bindings: [
      live('Alt 1–9', 'Editor: tag the selection (tag mode)'),
      live('Alt Enter · Alt ⌫', 'Editor: accept / dismiss a suggestion'),
      live('Alt ← →', 'Editor: back / forward through your jumps'),
      live('Alt 1–9', 'Every other tool: the hovered/selected zone’s digit control, declared per zone'),
    ],
  },
  {
    id: 'disc', label: 'Disc (variable)', enteredBy: 'A focused disc switch / stepped disc — the variable control takes the digit row',
    bindings: [
      live('1–9', 'Pick a stop on the focused stepped disc by number (1/2 = off/on on a switch)'),
      live('← →', 'Step the focused disc down / up'),
      live('Enter', 'Flip the focused disc switch'),
    ],
  },
  {
    id: 'sync', label: 'Suite sync', enteredBy: 'Caps layer, home row — the state of saving and syncing, and its acts',
    bindings: [
      live('Z', 'Undo (the sync layer’s first verb; the deck shows what it takes back)'),
      live('S', 'Sync state: online/offline, captures waiting to send, undo/redo depth'),
      live('Shift+Z', 'Redo outside a text box (actions that declared a redo)'),
    ],
  },
  {
    id: 'island', label: 'Island', enteredBy: 'The island itself — pointer, touch and keyboard shapes of the same deck',
    bindings: [
      live('Hover / select', 'The thing under the pointer (or clicked to pin) owns 1–9; the deck names it. Moving from it straight to the island takes it along'),
      live('Hold a thing', 'Touch, pen or mouse: hold still on a card or row and it is selected without opening; the island keeps its controls up'),
      live('Let go', 'Esc, a tap or click on empty page, or the × on the island clears the selection'),
      live('← → · Enter', 'Walk the deck’s controls without a pointer'),
      live('Esc', 'Dismiss the deck / close the open layer'),
      live('? on Caps', 'The cheat sheet: every key on every layer, read from this registry'),
      live('Long-press', 'Long-press the phone pill for the cheat sheet; tap opens the menu sheet'),
    ],
  },
];

// ── Page × zone contexts: the census ──────────────────────────────────────

export type ContextStatus = 'live' | 'mapped';

export interface PageContext {
  /** Route area (first segment; '' is Home). */
  area: string;
  label: string;
  /** What owns 1–9 here today, in plain words. */
  digits: string;
  status: ContextStatus;
}

/**
 * Every suite page area, mapped. `live` means a stage or zone already
 * publishes into the deck there; `mapped` means the context is named and
 * reserved (the fallback route descriptor still names the place) and the
 * zone registrations are the named remainder — no surface is unmapped,
 * and none pretends to have controls it does not.
 */
export const PAGE_CONTEXTS: readonly PageContext[] = [
  { area: '', label: 'Home', digits: 'Your-day zones: invites (1 accept), shoot days (8 on set), tasks (1 done), unread (5), updates (2)', status: 'live' },
  { area: 'community', label: 'Home (community)', digits: 'Redirects to Home — its zones', status: 'live' },
  { area: 'hub', label: 'Hub', digits: 'Next-up jumps from the project brain', status: 'live' },
  { area: 'help', label: 'Help', digits: 'Support cases and the new-case form; no zone of its own', status: 'live' },
  { area: 'projects', label: 'Projects / project hub', digits: 'Project-card zone (2 open, 3 write, 9 archive); stage + hub jumps', status: 'live' },
  { area: 'editor', label: 'ScriptOS editor', digits: 'Scene-card zone (2 = jump to scene); stage save/scene fields', status: 'live' },
  { area: 'studio', label: 'Studio (all sections)', digits: 'Section + tool rail zones (2 open) in every section; crew-member zone (5 message)', status: 'live' },
  { area: 'lounge', label: 'Lounge', digits: 'Channel zone (2 open, 8 join voice), crew zone (5 message); stage presence', status: 'live' },
  { area: 'call', label: 'Call', digits: 'Call activity controls on the island', status: 'live' },
  { area: 'portfolio', label: 'Portfolio', digits: 'Work-card zone (2 play/open, 6 link); stage works field', status: 'live' },
  { area: 'showcase', label: 'Showcase', digits: 'Public page — no island, no keys', status: 'mapped' },
  { area: 'jobs', label: 'Jobs board', digits: 'Job-card zone (1 apply, 2 open, 9 more), my-job zone (9 close); stage counts', status: 'live' },
  { area: 'crew', label: 'Crew', digits: 'Person-card zone (2 profile, 5 message); stage counts', status: 'live' },
  { area: 'cast', label: 'Cast', digits: 'Tape zone (2 open link, 9 withdraw)', status: 'live' },
  { area: 'direct', label: 'Live day', digits: 'Read-only page — no zone; the island\'s stage names the day', status: 'mapped' },
  { area: 'cavern', label: 'Cavern', digits: 'Full-screen cavern; no zone — Esc/minimise returns to Sound', status: 'mapped' },
  { area: 'today', label: 'Today', digits: 'Redirects to Home — your-day zones', status: 'live' },
  { area: 'profile', label: 'Profile', digits: 'Script/project/job row zones (2 open, 3 write)', status: 'live' },
  { area: 'settings', label: 'Settings', digits: 'Section zones (7 view); the keymap editor lives here', status: 'live' },
  { area: 'welcome', label: 'Welcome', digits: 'Path-card zone (1 choose)', status: 'live' },
  { area: 'split', label: 'Split screen', digits: 'No dock in a pane; each pane’s own keys', status: 'mapped' },
  { area: 'admin', label: 'Admin', digits: 'Queue-card zone (2 open) + admin links', status: 'live' },
  { area: 'auth', label: 'Auth', digits: 'No island on auth pages', status: 'mapped' },
];

/** The Studio sections as contexts of their own (the Q–P row lands on these). */
export const STUDIO_CONTEXTS: readonly PageContext[] = [
  { area: 'studio:home', label: 'Studio · Home', digits: 'Section stage + next-up jumps', status: 'live' },
  { area: 'studio:write', label: 'Studio · Write', digits: 'Tool rail zones (2 open story/characters/scenes/world/…)', status: 'live' },
  { area: 'studio:library', label: 'Studio · Library', digits: 'Tool rail zones (2 open references/boards/sound/…); mood-board tab/card zones (2 open/select, 3 rename/edit note, 6 share, 7 bring to front, 9 delete/remove); sound stage', status: 'live' },
  { area: 'studio:prep', label: 'Studio · Prep', digits: 'Tool rail zones (2 open breakdown/schedule/…); crew zone (5 message); strip zones (1 mark status, 2 open card, 9/3 move day), breakdown element zones (2 open)', status: 'live' },
  { area: 'studio:shoot', label: 'Studio · Shoot', digits: 'Tool rail zones (2 open on-set/logs); on-set activity', status: 'live' },
  { area: 'studio:post', label: 'Studio · Post', digits: 'Tool rail zones (2 open review/pipeline/…)', status: 'live' },
  { area: 'studio:release', label: 'Studio · Release', digits: 'Tool rail zones (2 open share links/promos); share zones (6 set visibility/copy link, 2 preview, 1 lookbook toggle)', status: 'live' },
  { area: 'studio:office', label: 'Studio · Office', digits: 'Tool rail zones (2 open money/paperwork/…); money zones (1 mark paid/approve hours, 9 remove spend/reject hours)', status: 'live' },
];

/** The context a pathname stands in. Unknown areas still resolve — the census test keeps this total over the route tree. */
export function contextForPath(pathname: string): PageContext {
  const first = pathname.split('/').filter(Boolean)[0] ?? '';
  return PAGE_CONTEXTS.find((c) => c.area === first) ?? { area: first, label: first.replace(/-/g, ' '), digits: 'Fallback descriptor', status: 'mapped' };
}

