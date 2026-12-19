// The Caps-layer keymap registry (owner, 2026-12-12): one table every surface
// reads, so what the deck shows is what the keys do.
//
//   Tab          the project picker (the Tab layer: arrows / 1–9 / Enter)
//   Q W E R T Y U I O P   every suite app, in production-workflow order —
//                the order IS the map: Home (Q) leads the deck, the rest
//                (W–P) follow the Map/Split cluster in the same sequence
//   1–9          the controls of the thing you hover or have selected —
//                a verb grammar, the same digit meaning the same verb in
//                every tool (selection > hover > page default)
//   ~ search · \ split · 0 the Map · Z undo · Esc put the island away
//
// This supersedes the Nov 26 verb row (Q create, W Map, E find, R view,
// T share, Y people, U note, I live, P project, O undo, 1–5 apps): the
// verbs moved to the digit grammar below, the Map to 0, project to Tab,
// undo to Z, and E is Library like every other app-row key — there is no
// silent alias any more.
//
// Layers beyond Caps base (Shift, Tab, Ctrl, Alt, the variable disc, suite
// sync, the island's own) are registered in keymap-census.ts (LAYERS, with
// the page census) with an honest status:
// `live` bindings are wired in the deck (or the editor, for Alt/Ctrl);
// `mapped` bindings have a reserved home and a named remainder in
// backlog-detail.md — they are never shown as working keys.

import { resolveLayerHold, type LayerHoldKey } from './layerHold';

export const APP_ROW_KEYS = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'] as const;
export type AppRowKey = (typeof APP_ROW_KEYS)[number];

export interface SuiteApp {
  id: string;
  name: string;
  key: AppRowKey;
  href: string;
  /** Shift+key: the app's secondary door — the other place that app is for. */
  door: { label: string; href: string };
}

/**
 * Every suite app on the Q–P row, in production-workflow order (owner,
 * 2026-12-13 deck order): Home, then Write → Library (references) → Prep →
 * Shoot → Post → Release (the making spine), Office (money/paperwork closes
 * a production), Lounge (crew/community), Portfolio (the public showcase —
 * the final outward step). This list is both the visual app order on the
 * deck and the key row, so the two cannot drift; rebinding swaps keys by
 * app id, never positions in this list, and a stored rebind keeps meaning
 * the same app whatever the house order.
 */
export const SUITE_APPS: readonly SuiteApp[] = [
  { id: 'home', name: 'Home', key: 'q', href: '/', door: { label: 'Your day', href: '/#today-set' } },
  { id: 'write', name: 'Write', key: 'w', href: '/editor', door: { label: 'Scenes', href: '/studio?tab=story&section=scenes' } },
  { id: 'library', name: 'Library', key: 'e', href: '/studio?tab=library', door: { label: 'Mood boards', href: '/studio?tab=library&section=boards' } },
  { id: 'prep', name: 'Prep', key: 'r', href: '/studio?tab=production&view=readiness', door: { label: 'Schedule', href: '/studio?tab=production&view=schedule' } },
  { id: 'shoot', name: 'Shoot', key: 't', href: '/studio?tab=production&view=onset', door: { label: 'Call sheets', href: '/call' } },
  { id: 'post', name: 'Post', key: 'y', href: '/studio?tab=post', door: { label: 'Cut review', href: '/studio?tab=post&section=review' } },
  { id: 'release', name: 'Release', key: 'u', href: '/studio?tab=share', door: { label: 'Promos', href: '/studio?tab=library&section=promos' } },
  { id: 'office', name: 'Office', key: 'i', href: '/studio?tab=production&view=money', door: { label: 'Paperwork', href: '/studio?tab=production&view=paperwork' } },
  { id: 'lounge', name: 'Lounge', key: 'o', href: '/lounge', door: { label: 'Crew', href: '/crew' } },
  { id: 'portfolio', name: 'Portfolio', key: 'p', href: '/portfolio', door: { label: 'Manage works', href: '/portfolio/manage' } },
];

/**
 * The deck, left to right (owner, 2026-12-13, from his Lounge shot):
 * Home · Projects · Search | Tool Map · Split | the remaining suite apps
 * in workflow order (Undo, when there is one, rides after them) |
 * Notifications · Profile · Sound · Settings. `|` is a divider rule.
 * The compact phone dock is the same row scrolled sideways; the phone
 * sheet follows the same clusters. Tests hold the render to this order.
 */
export const DECK_ORDER: readonly string[] = [
  'home', 'projects', 'search', '|',
  'map', 'split', '|',
  ...SUITE_APPS.slice(1).map((a) => a.id), 'undo', '|',
  'notifications', 'profile', 'sound', 'settings',
];

/** The island's own verbs on the Caps layer. Never handed to a zone control. */
export const ISLAND_VERBS = {
  project: 'tab',
  search: '~',
  split: '\\',
  map: '0',
  undo: 'z',
  sync: 's',
  cheat: '?',
  dismiss: 'escape',
} as const;
export type IslandVerb = keyof typeof ISLAND_VERBS;

/** Keys the Caps layer gives contextual (zone/tool) controls: the digit row. */
export const CONTROL_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
export type ControlKey = (typeof CONTROL_KEYS)[number];

/**
 * The 1–9 verb grammar: a digit means the same verb in every tool, so a
 * zone control that declares its verb always lands on the same digit.
 * Undeclared controls fill the free digits in order. Shift+1–9 is the
 * overflow row for zones with more than nine controls.
 */
export const VERB_GRAMMAR: ReadonlyArray<{ key: ControlKey; verb: string; meaning: string }> = [
  { key: '1', verb: 'create', meaning: 'Create / confirm — the primary act on the thing' },
  { key: '2', verb: 'open', meaning: 'Open / go to the thing' },
  { key: '3', verb: 'edit', meaning: 'Edit the thing' },
  { key: '4', verb: 'note', meaning: 'Add a note on the thing' },
  { key: '5', verb: 'people', meaning: 'People — message / assign / invite' },
  { key: '6', verb: 'share', meaning: 'Share or export the thing' },
  { key: '7', verb: 'view', meaning: 'Change how the thing is viewed' },
  { key: '8', verb: 'live', meaning: 'The live thing — join, start, go on set' },
  { key: '9', verb: 'more', meaning: 'More — the secondary acts on the thing' },
];

export type PillSlot = (typeof VERB_GRAMMAR)[number]['verb'];

/** Each verb's house digit, derived from the grammar so the two cannot drift. */
export const SLOT_KEYS: Record<PillSlot, ControlKey> = Object.fromEntries(
  VERB_GRAMMAR.map((v) => [v.verb, v.key]),
) as Record<PillSlot, ControlKey>;

// ── Hover / select precedence ─────────────────────────────────────────────

export type ContextSource = 'selected' | 'hover' | 'page';

/**
 * What the keys act on (owner, 2026-12-12): selection beats hover beats
 * the page default, and the deck always names the winner — no invisible
 * context switches.
 */
export function resolveContextSource(input: { selected: boolean; hovered: boolean }): ContextSource {
  if (input.selected) return 'selected';
  if (input.hovered) return 'hover';
  return 'page';
}

// ── Customization ─────────────────────────────────────────────────────────

/** A person’s rebinding: app id → row key, verb → digit, island verb → key. Anything absent keeps the house key. */
export interface KeymapOverrides {
  apps?: Record<string, string>;
  verbs?: Partial<Record<PillSlot, string>>;
  /** Island verbs → key; `hold` is the key held on its own to bring the layer up without Caps Lock (lib/island/layerHold.ts). */
  island?: Partial<Record<IslandVerb, string>> & { hold?: string; caps?: string };
}

export interface ResolvedKeymap {
  /** App id → the key that opens it. */
  appKeys: Record<string, string>;
  /** Verb → digit. */
  verbKeys: Record<PillSlot, string>;
  islandKeys: Record<IslandVerb, string>;
  /** The key held on its own for the layer without Caps Lock ('off' for none). */
  layerHold: LayerHoldKey;
  /** Whether Caps Lock turns the layer on ('off' in island.caps leaves Caps Lock to type capitals only). */
  capsLock: boolean;
  /** Human-readable conflicts; a conflicting override is not applied. */
  conflicts: string[];
}

export const KEYMAP_PRESETS: ReadonlyArray<{ id: string; label: string; overrides: KeymapOverrides }> = [
  { id: 'house', label: 'House map (Q–P apps, 1–9 verbs, Tab project)', overrides: {} },
  { id: 'write-first', label: 'Write first (Write on Q, Home on W)', overrides: { apps: { write: 'q', home: 'w' } } },
  { id: 'lounge-first', label: 'Lounge first (Lounge on Q, Home on O)', overrides: { apps: { lounge: 'q', home: 'o' } } },
];

/**
 * Apply a person’s overrides over the house map. A key may mean one thing
 * on a layer: an override that would collide (two apps on Q, a verb digit
 * taken twice, an island verb on an app key) is refused and named, and
 * the house key stands — the deck can never show a key that does two
 * things. Swaps are fine: they are applied as a set, not one by one.
 */
export function resolveKeymap(overrides: KeymapOverrides = {}): ResolvedKeymap {
  const conflicts: string[] = [];

  const appKeys: Record<string, string> = Object.fromEntries(SUITE_APPS.map((a) => [a.id, a.key]));
  const wantedApps = { ...appKeys, ...pickKnown(overrides.apps, Object.keys(appKeys)) };
  if (isPermutation(Object.values(wantedApps), [...APP_ROW_KEYS])) {
    Object.assign(appKeys, wantedApps);
  } else if (overrides.apps && Object.keys(overrides.apps).length) {
    conflicts.push('App keys must stay one app per Q–P key; the house row stands.');
  }

  const verbKeys: Record<PillSlot, string> = { ...SLOT_KEYS };
  const wantedVerbs = { ...verbKeys, ...pickKnown(overrides.verbs, Object.keys(verbKeys)) };
  if (isPermutation(Object.values(wantedVerbs), [...CONTROL_KEYS])) {
    Object.assign(verbKeys, wantedVerbs);
  } else if (overrides.verbs && Object.keys(overrides.verbs).length) {
    conflicts.push('Verb keys must stay one verb per 1–9 digit; the house grammar stands.');
  }

  const islandKeys: Record<IslandVerb, string> = { ...ISLAND_VERBS };
  for (const [verb, key] of Object.entries(overrides.island ?? {})) {
    if (!(verb in islandKeys) || !key) continue;
    const k = key.toLowerCase();
    const taken = [...Object.values(appKeys), ...Object.values(verbKeys),
      ...Object.entries(islandKeys).filter(([v]) => v !== verb).map(([, v]) => v)];
    if (taken.includes(k)) {
      conflicts.push(`“${k}” already means something else on the Caps layer; ${verb} keeps “${islandKeys[verb as IslandVerb]}”.`);
    } else {
      islandKeys[verb as IslandVerb] = k;
    }
  }

  return { appKeys, verbKeys, islandKeys, layerHold: resolveLayerHold(overrides.island?.hold), capsLock: overrides.island?.caps !== 'off', conflicts };
}

function pickKnown<T extends Record<string, string | undefined>>(src: T | undefined, known: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(src ?? {})) if (known.includes(k) && v) out[k] = v.toLowerCase();
  return out;
}

function isPermutation(values: string[], of: string[]): boolean {
  return values.length === of.length && new Set(values).size === of.length && values.every((v) => of.includes(v));
}

// Persistence: per device cache, synced to the account (ui_prefs.keymap)
// by Settings/the deck — see lib/os/uiPrefs.ts.
export const KEYMAP_KEY = 'mc_keymap_overrides';
export const KEYMAP_EVENT = 'mc-keymap-change';

/** Tolerant reader for stored overrides (device storage or the account's ui_prefs.keymap): junk reads as the house map. */
export function parseKeymapOverrides(parsed: unknown): KeymapOverrides {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const r = parsed as Record<string, unknown>;
  const section = (v: unknown): Record<string, string> | undefined =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => typeof x === 'string')) as Record<string, string>
      : undefined;
  return { apps: section(r.apps), verbs: section(r.verbs) as KeymapOverrides['verbs'], island: section(r.island) as KeymapOverrides['island'] };
}

export function readKeymapOverrides(storage?: Pick<Storage, 'getItem'>): KeymapOverrides {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    return parseKeymapOverrides(store ? JSON.parse(store.getItem(KEYMAP_KEY) ?? '{}') : {});
  } catch {
    return {};
  }
}

/** Save on this device and tell the deck at once. Returns what was resolved (conflicts included). */
export function writeKeymapOverrides(overrides: KeymapOverrides, storage?: Pick<Storage, 'setItem'>): ResolvedKeymap {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    store?.setItem(KEYMAP_KEY, JSON.stringify(overrides));
  } catch { /* private window or full storage: the map still applies for this page via the event */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(KEYMAP_EVENT));
  return resolveKeymap(overrides);
}
