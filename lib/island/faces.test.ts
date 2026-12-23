import { describe, expect, it } from 'vitest';
import { IDENTITY_FACES, faceConflicts } from './faces';
import { CONTROL_KEYS, ISLAND_VERBS, SUITE_APPS } from './keymap';

describe('identity faces (Project / Script / Scenes)', () => {
  it('collide with nothing in the keymap', () => {
    expect(faceConflicts()).toEqual([]);
    expect(faceConflicts([...IDENTITY_FACES, IDENTITY_FACES[0]])).toHaveLength(1);
    const verbKeys = Object.values(ISLAND_VERBS) as string[];
    for (const f of IDENTITY_FACES) {
      if (!f.shift) { // an unshifted face must be free on the Caps layer
        expect(SUITE_APPS.map((a) => a.key as string)).not.toContain(f.key);
        expect([...CONTROL_KEYS] as string[]).not.toContain(f.key);
        if (f.key !== 'tab') expect(verbKeys).not.toContain(f.key);
      }
    }
  });
  it('Scenes is Write’s own secondary door', () => {
    const write = SUITE_APPS.find((a) => a.id === 'write')!;
    expect(write.door.label).toBe('Scenes');
    expect(IDENTITY_FACES.find((f) => f.id === 'scenes')!.key).toBe(write.key);
  });
});
