import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getValidToken = vi.fn();
const refreshAccessToken = vi.fn();
vi.mock('./auth', () => ({ getValidToken: () => getValidToken(), refreshAccessToken: () => refreshAccessToken() }));

import { searchSpotify } from './search';

const reply = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body }) as Response;

describe('searchSpotify', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    getValidToken.mockReset().mockResolvedValue('t1');
    refreshAccessToken.mockReset().mockResolvedValue('t2');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('returns the tracks Spotify serves, without its null placeholders', async () => {
    fetchMock.mockResolvedValue(reply(200, { tracks: { items: [{ id: 'a' }, null] } }));
    expect(await searchSpotify('rain', 'track')).toEqual([{ id: 'a' }]);
  });

  it('refreshes a refused token once and tries again', async () => {
    fetchMock.mockResolvedValueOnce(reply(401, {})).mockResolvedValueOnce(reply(200, { tracks: { items: [{ id: 'b' }] } }));
    expect(await searchSpotify('rain', 'track')).toEqual([{ id: 'b' }]);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer t2');
  });

  it('says why Spotify refused, not just that it failed', async () => {
    fetchMock.mockResolvedValue(reply(403, { error: { message: 'Forbidden' } }));
    await expect(searchSpotify('rain', 'track')).rejects.toThrow(/User Management/);
    fetchMock.mockResolvedValue(reply(429, {}));
    await expect(searchSpotify('rain', 'track')).rejects.toThrow(/rate-limiting/);
  });

  it('asks nothing for an empty search, and says to connect when there is no token', async () => {
    expect(await searchSpotify('   ', 'track')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    getValidToken.mockResolvedValue(null);
    await expect(searchSpotify('rain', 'track')).rejects.toThrow(/Connect Spotify/);
  });
});
