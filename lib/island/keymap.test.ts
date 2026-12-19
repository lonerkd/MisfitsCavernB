import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  APP_ROW_KEYS, CONTROL_KEYS, DECK_ORDER, ISLAND_VERBS, KEYMAP_PRESETS,
  SLOT_KEYS, SUITE_APPS, VERB_GRAMMAR,
  readKeymapOverrides, resolveContextSource, resolveKeymap, writeKeymapOverrides,
} from './keymap';
import { LAYERS, PAGE_CONTEXTS, STUDIO_CONTEXTS, contextForPath } from './keymap-census';
import { areasOf } from './coverage';

describe('the Caps layer (owner, 2026-12-12)', () => {
  it('puts every suite app on the Q–P row, workflow order, one app per key', () => {
    expect(SUITE_APPS.map((a) => a.key)).toEqual([...APP_ROW_KEYS]);
    expect(SUITE_APPS.map((a) => a.name)).toEqual([
      'Home', 'Write', 'Library', 'Prep', 'Shoot', 'Post', 'Release', 'Office', 'Lounge', 'Portfolio',
    ]);
    expect(new Set(SUITE_APPS.map((a) => a.href)).size).toBe(SUITE_APPS.length);
    expect(SUITE_APPS.every((a) => a.href.startsWith('/'))).toBe(true);
  });

  it('the deck stands in the owner’s order (2026-12-13), no app dropped or doubled', () => {
    expect([...DECK_ORDER]).toEqual([
      'home', 'projects', 'search', '|',
      'map', 'split', '|',
      'write', 'library', 'prep', 'shoot', 'post', 'release', 'office', 'lounge', 'portfolio', 'undo', '|',
      'notifications', 'profile', 'sound', 'settings',
    ]);
    // The apps on the deck are exactly the Q–P row, in the same sequence:
    // Home leads, the rest follow Map/Split — order is the map.
    const deckApps = DECK_ORDER.filter((id) => SUITE_APPS.some((a) => a.id === id));
    expect(deckApps).toEqual(SUITE_APPS.map((a) => a.id));
    expect(new Set(deckApps).size).toBe(SUITE_APPS.length);
    // Rebinds are keyed by app id, so a stored swap still means the same
    // apps after the deck moved around them.
    expect(resolveKeymap({ apps: { lounge: 'q', home: 'o' } }).appKeys).toMatchObject({ lounge: 'q', home: 'o', write: 'w' });
  });

  it('Tab is the project, 0 the Map, Z undo, ~ search, \\ split, S sync, ? cheat sheet', () => {
    expect(ISLAND_VERBS).toMatchObject({ project: 'tab', map: '0', undo: 'z', search: '~', split: '\\', sync: 's', cheat: '?' });
  });

  it('every app has a Shift secondary door, distinct from its front door', () => {
    for (const a of SUITE_APPS) {
      expect(a.door.label.length, a.id).toBeGreaterThan(0);
      expect(a.door.href.startsWith('/'), a.id).toBe(true);
      expect(a.door.href, a.id).not.toBe(a.href);
    }
    expect(SUITE_APPS.find((a) => a.id === 'library')?.door.label).toBe('Mood boards');
  });

  it('the 1–9 verb grammar is one verb per digit and SLOT_KEYS derives from it', () => {
    expect(VERB_GRAMMAR.map((v) => v.key)).toEqual([...CONTROL_KEYS]);
    for (const v of VERB_GRAMMAR) expect(SLOT_KEYS[v.verb]).toBe(v.key);
    expect(SLOT_KEYS).toMatchObject({ create: '1', open: '2', note: '4', people: '5', share: '6', view: '7', live: '8' });
  });

  it('no key means two things on the Caps layer', () => {
    const keys = [
      ...SUITE_APPS.map((a) => a.key),
      ...CONTROL_KEYS,
      ISLAND_VERBS.project, ISLAND_VERBS.search, ISLAND_VERBS.split, ISLAND_VERBS.map, ISLAND_VERBS.undo,
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('registers every layer, each with bindings and an honest status', () => {
    expect(LAYERS.map((l) => l.id)).toEqual(['caps', 'shift', 'tab', 'ctrl', 'alt', 'disc', 'sync', 'island']);
    for (const layer of LAYERS) {
      expect(layer.bindings.length, layer.id).toBeGreaterThan(0);
      expect(layer.enteredBy.length, layer.id).toBeGreaterThan(0);
    }
    // Every layer binding is live now (2026-12-13 remainder); a future mapped
    // binding must be named here deliberately, never hidden.
    expect(LAYERS.flatMap((l) => l.bindings).every((b) => b.status === 'live')).toBe(true);
  });

  it('maps every suite page area — no unmapped surface', () => {
    const pages: string[] = [];
    const walk = (dir: string, rel: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isDirectory()) walk(join(dir, e.name), `${rel}/${e.name}`);
        else if (e.name === 'page.tsx') pages.push(`${rel}/page.tsx`);
      }
    };
    walk(join(process.cwd(), 'app', '(suite)'), 'app/(suite)');
    const areas = areasOf(pages);
    const mapped = new Set(PAGE_CONTEXTS.map((c) => c.area));
    for (const area of areas) expect(mapped.has(area), `/${area} has no keymap context`).toBe(true);
    expect(STUDIO_CONTEXTS).toHaveLength(8);
    expect(contextForPath('/editor').label).toContain('ScriptOS');
    expect(contextForPath('/').area).toBe('');
    expect(contextForPath('/some-new-page').status).toBe('mapped');
  });

  it('selection beats hover beats the page', () => {
    expect(resolveContextSource({ selected: true, hovered: true })).toBe('selected');
    expect(resolveContextSource({ selected: false, hovered: true })).toBe('hover');
    expect(resolveContextSource({ selected: false, hovered: false })).toBe('page');
  });
});

describe('customization', () => {
  it('the house map resolves to itself with no conflicts', () => {
    const r = resolveKeymap({});
    expect(r.conflicts).toEqual([]);
    expect(r.appKeys.write).toBe('w');
    expect(r.verbKeys.people).toBe('5');
    expect(r.islandKeys.project).toBe('tab');
  });

  it('a swap applies as a set; presets all resolve clean', () => {
    for (const preset of KEYMAP_PRESETS) expect(resolveKeymap(preset.overrides).conflicts, preset.id).toEqual([]);
    expect(resolveKeymap({ apps: { write: 'q', home: 'w' } }).appKeys).toMatchObject({ write: 'q', home: 'w' });
    expect(resolveKeymap({ verbs: { create: '9', more: '1' } }).verbKeys).toMatchObject({ create: '9', more: '1' });
  });

  it('a colliding override is refused and named; the house key stands', () => {
    const r = resolveKeymap({ apps: { write: 'q' } }); // Home already on Q, no swap offered
    expect(r.appKeys.write).toBe('w');
    expect(r.conflicts.join(' ')).toMatch(/one app per Q–P key/);
    const v = resolveKeymap({ island: { map: 'q' } }); // Q is Home
    expect(v.islandKeys.map).toBe('0');
    expect(v.conflicts.join(' ')).toMatch(/already means something else/);
    expect(resolveKeymap({ island: { map: 'm' } }).islandKeys.map).toBe('m');
  });

  it('overrides persist per device and read back; junk reads as the house map', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
    writeKeymapOverrides({ apps: { write: 'q', home: 'w' } }, storage);
    expect(readKeymapOverrides(storage).apps).toEqual({ write: 'q', home: 'w' });
    store.set('mc_keymap_overrides', '{oops');
    expect(readKeymapOverrides(storage)).toEqual({});
    store.set('mc_keymap_overrides', JSON.stringify({ apps: { write: 3 }, verbs: 'no' }));
    expect(readKeymapOverrides(storage)).toEqual({ apps: {}, verbs: undefined, island: undefined });
  });
});
