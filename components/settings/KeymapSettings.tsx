'use client';

// The keymap editor (Settings › Appearance): the Caps layer is yours to
// rebind on this device. Choosing a key another app (or verb) holds swaps
// the two, so the map can never collide; presets and the house reset are
// one tap. The registry (lib/island/keymap.ts) resolves and refuses any
// stored map that would mean two things with one key.

import React, { useState } from 'react';
import {
  APP_ROW_KEYS, CONTROL_KEYS, KEYMAP_PRESETS, SUITE_APPS, VERB_GRAMMAR,
  readKeymapOverrides, resolveKeymap, writeKeymapOverrides,
  type KeymapOverrides, type PillSlot,
} from '@/lib/island/keymap';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';

export function KeymapSettings() {
  const [overrides, setOverrides] = useState<KeymapOverrides>(() => readKeymapOverrides());
  const resolved = resolveKeymap(overrides);

  const apply = (next: KeymapOverrides) => {
    writeKeymapOverrides(next);
    setOverrides(next);
  };

  /** Rebind an app to a row key, swapping with whoever holds it. */
  const rebindApp = (appId: string, key: string) => {
    const holder = SUITE_APPS.find((a) => resolved.appKeys[a.id] === key);
    const apps = { ...(overrides.apps ?? {}), [appId]: key };
    if (holder && holder.id !== appId) apps[holder.id] = resolved.appKeys[appId];
    apply({ ...overrides, apps });
  };

  /** Rebind a verb to a digit, swapping with whoever holds it. */
  const rebindVerb = (verb: PillSlot, key: string) => {
    const holder = VERB_GRAMMAR.find((v) => resolved.verbKeys[v.verb] === key);
    const verbs = { ...(overrides.verbs ?? {}), [verb]: key };
    if (holder && holder.verb !== verb) verbs[holder.verb] = resolved.verbKeys[verb];
    apply({ ...overrides, verbs });
  };

  return (
    <div style={{ padding: '12px 16px' }}>
      <div style={{ fontSize: 13, color: 'var(--fg)' }}>Caps Lock keys</div>
      <div style={{ fontSize: 11, color: 'var(--fg-dim)', marginTop: 4, lineHeight: 1.4 }}>
        Tab is the project, Q–P are the apps, 1–9 control the thing you hover or select.
        Rebind them here, on this device; choosing a taken key swaps the two.
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        {KEYMAP_PRESETS.map((preset) => (
          <Button key={preset.id} type="button" variant="quiet" size="sm" onClick={() => apply(preset.overrides)}>
            {preset.label}
          </Button>
        ))}
      </div>
      {resolved.conflicts.map((c) => (
        <div key={c} role="status" style={{ fontSize: 11, color: 'var(--warn)', marginTop: 8 }}>{c}</div>
      ))}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8, marginTop: 12 }}>
        {SUITE_APPS.map((app) => (
          <label key={app.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12, color: 'var(--fg)' }}>
            {app.name}
            <Select
              size="sm"
              aria-label={`${app.name} key`}
              value={resolved.appKeys[app.id]}
              onChange={(e) => rebindApp(app.id, e.target.value)}
            >
              {APP_ROW_KEYS.map((k) => <option key={k} value={k}>{k.toUpperCase()}</option>)}
            </Select>
          </label>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8, marginTop: 12 }}>
        {VERB_GRAMMAR.map((v) => (
          <label key={v.verb} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 12, color: 'var(--fg)' }} title={v.meaning}>
            {v.verb[0].toUpperCase() + v.verb.slice(1)}
            <Select
              size="sm"
              aria-label={`${v.verb} key`}
              value={resolved.verbKeys[v.verb]}
              onChange={(e) => rebindVerb(v.verb, e.target.value)}
            >
              {CONTROL_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
            </Select>
          </label>
        ))}
      </div>
    </div>
  );
}
