import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';

// The Caps keymap follows the account (ui_prefs.keymap): name-to-key maps
// for apps/verbs/island, shape-bounded, private to its owner. The guidance
// branch rides the same migration (it was missing; saves were refused).
let cast: Cast;
beforeAll(async () => { cast = await createCast(); });
afterAll(async () => { await destroyCast(cast); });

const set = (patch: unknown) => cast.sam.client.rpc('set_my_ui_prefs', { p_patch: patch as never });

describe('ui_prefs.keymap', () => {
  it('keeps a rebinding and reads it back', async () => {
    const keymap = { apps: { write: 'q', home: 'w' }, verbs: { create: '9', more: '1' }, island: { map: 'm' } };
    expect((await set({ keymap })).error).toBeNull();
    expect((await cast.sam.client.rpc('get_my_ui_prefs')).data).toMatchObject({ keymap });
    expect((await set({ keymap: {} })).error).toBeNull();
  });

  it('refuses anything that is not a bounded name-to-key map', async () => {
    for (const bad of [
      { keymap: 'q' },
      { keymap: { apps: 'q' } },
      { keymap: { apps: { write: 3 } } },
      { keymap: { apps: { write: 'a-very-long-key-name' } } },
      { keymap: { css: { body: 'x' } } },
      { keymap: { apps: { write: 'q' }, extra: {} } },
    ]) {
      expect((await set(bad)).error, JSON.stringify(bad)).not.toBeNull();
    }
  });

  it('is its owner’s alone', async () => {
    await cast.jordan.client.rpc('set_my_ui_prefs', { p_patch: { keymap: { apps: { lounge: 'q', home: 'o' } } } as never });
    expect((await cast.sam.client.rpc('get_my_ui_prefs')).data).not.toMatchObject({ keymap: { apps: { lounge: 'q' } } });
    expect((await cast.jordan.client.rpc('get_my_ui_prefs')).data).toMatchObject({ keymap: { apps: { lounge: 'q', home: 'o' } } });
  });

  it('guidance saves too (the branch this migration adds)', async () => {
    expect((await set({ guidance: { off: true, mutedProjects: [] } })).error).toBeNull();
    expect((await set({ guidance: { off: 'yes' } })).error).not.toBeNull();
    expect((await set({ guidance: { mutedProjects: ['not-a-uuid'] } })).error).not.toBeNull();
  });
});
