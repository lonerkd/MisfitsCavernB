import { beforeEach, describe, expect, it } from 'vitest';
import { forgetSearches } from '../references/fresh';
import { freshTracks, type SpotifyTrackLike } from './fresh-tracks';

// A fake catalogue of 30 tracks in pages of ten; every third is spoken word.
const CATALOGUE: SpotifyTrackLike[] = Array.from({ length: 30 }, (_, i) => ({
  id: `t${i}`, uri: `spotify:track:${i}`, name: `Track ${i}`,
  artists: [{ name: `Artist ${i}` }],
  album: { name: i % 3 === 0 ? 'Comedy Special' : 'Film (Original Score)' },
}));
const calls: number[] = [];
const fetchPage = async (_q: string, offset: number) => { calls.push(offset); return CATALOGUE.slice(offset, offset + 10); };

describe('freshTracks', () => {
  beforeEach(() => { forgetSearches(); calls.length = 0; });

  it('drops spoken word and what the project saved', async () => {
    const { items } = await freshTracks('cue', new Set(['spotify:track:1']), fetchPage);
    const ids = items.map((t) => t.id);
    expect(ids).not.toContain('t0');
    expect(ids).not.toContain('t3');
    expect(ids).not.toContain('t1');
    expect(ids.length).toBeGreaterThanOrEqual(8);
  });

  it('asking again shows new results, then starts over when every page is shown', async () => {
    const first = (await freshTracks('cue', undefined, fetchPage)).items.map((t) => t.id);
    const second = (await freshTracks('Cue ', undefined, fetchPage)).items.map((t) => t.id);
    expect(second.length).toBeGreaterThan(0);
    expect(second.some((id) => first.includes(id))).toBe(false);
    let third = await freshTracks('cue', undefined, fetchPage);
    // Keep asking until the catalogue runs out; it then begins again and says so.
    for (let i = 0; i < 5 && !third.startedOver; i++) third = await freshTracks('cue', undefined, fetchPage);
    expect(third.startedOver).toBe(true);
    expect(third.items.map((t) => t.id)).toContain(first[0]);
  });

  it('other words are a search of their own', async () => {
    await freshTracks('cue', undefined, fetchPage);
    calls.length = 0;
    await freshTracks('another cue', undefined, fetchPage);
    expect(calls[0]).toBe(0);
  });
});
