import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createCast, destroyCast, type Cast } from './support/personas';

// BACKLOG 3.28: the Lounge's per-channel mute and pin follow the account (ui_prefs.lounge_muted and lounge_pinned): short lists of
// channel ids, private to their owner.
let cast: Cast;
beforeAll(async () => { cast = await createCast(); });
afterAll(async () => { await destroyCast(cast); });

const set = (who: 'sam' | 'jordan', patch: unknown) => cast[who].client.rpc('set_my_ui_prefs', { p_patch: patch as never });
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('ui_prefs.lounge_muted and lounge_pinned', () => {
  it('keeps both lists and reads them back', async () => {
    expect((await set('sam', { lounge_muted: [id(1), id(2)], lounge_pinned: [id(3)] })).error).toBeNull();
    expect((await cast.sam.client.rpc('get_my_ui_prefs')).data).toMatchObject({ lounge_muted: [id(1), id(2)], lounge_pinned: [id(3)] });
    expect((await set('sam', { lounge_muted: [] })).error).toBeNull();
    expect((await cast.sam.client.rpc('get_my_ui_prefs')).data).toMatchObject({ lounge_muted: [], lounge_pinned: [id(3)] });
  });

  it('refuses anything that is not a short list of channel ids', async () => {
    for (const bad of [
      { lounge_muted: 'general' },
      { lounge_muted: ['not-an-id'] },
      { lounge_pinned: [1] },
      { lounge_pinned: Array.from({ length: 101 }, (_, i) => id(i)) },
      { lounge_muted: { [id(1)]: true } },
    ]) {
      expect((await set('sam', bad)).error, JSON.stringify(bad)).not.toBeNull();
    }
  });

  it('is its owner’s alone, and an unknown key is still refused', async () => {
    expect((await set('jordan', { lounge_muted: [id(9)] })).error).toBeNull();
    expect((await cast.sam.client.rpc('get_my_ui_prefs')).data).not.toMatchObject({ lounge_muted: [id(9)] });
    expect((await cast.jordan.client.rpc('get_my_ui_prefs')).data).toMatchObject({ lounge_muted: [id(9)] });
    expect((await set('sam', { lounge_loud: [id(1)] })).error).not.toBeNull();
  });
});
