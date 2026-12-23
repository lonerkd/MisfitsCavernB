import { describe, expect, it } from 'vitest';
import { parseAccount, playFailureMessage, playRequestBody } from './account';

describe('parseAccount', () => {
  it('Premium is Spotify saying so, and only that', () => {
    expect(parseAccount({ product: 'premium', display_name: 'Peter' })).toEqual({ product: 'premium', isPremium: true, displayName: 'Peter' });
    expect(parseAccount({ product: 'free' })?.isPremium).toBe(false);
    expect(parseAccount({ product: 'open' })?.isPremium).toBe(false);
  });
  it('a body with no product is unknown, not Free', () => {
    expect(parseAccount({})).toBeNull();
    expect(parseAccount(null)).toBeNull();
    expect(parseAccount({ product: 7 })).toBeNull();
  });
});

describe('playRequestBody', () => {
  it('tracks and episodes play by uris; collections are a context', () => {
    expect(playRequestBody('spotify:track:4uLU6hMCjMI75M1A2tKUQC')).toEqual({ uris: ['spotify:track:4uLU6hMCjMI75M1A2tKUQC'] });
    expect(playRequestBody('spotify:episode:512ojhOuo1ktJprKbVcKyQ')).toEqual({ uris: ['spotify:episode:512ojhOuo1ktJprKbVcKyQ'] });
    expect(playRequestBody('spotify:playlist:37i9dQZF1DXcBWIGoYBM5M')).toEqual({ context_uri: 'spotify:playlist:37i9dQZF1DXcBWIGoYBM5M' });
    expect(playRequestBody('spotify:album:4aawyAB9vmqN3uQ7FjRGTy')).toEqual({ context_uri: 'spotify:album:4aawyAB9vmqN3uQ7FjRGTy' });
    expect(playRequestBody('spotify:artist:0TnOYISbd1XYRBk9myaseg')).toEqual({ context_uri: 'spotify:artist:0TnOYISbd1XYRBk9myaseg' });
  });
  it('an open.spotify.com link plays as its URI; anything else is refused', () => {
    expect(playRequestBody('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=x')).toEqual({ uris: ['spotify:track:4uLU6hMCjMI75M1A2tKUQC'] });
    expect(playRequestBody('https://example.com/track/4uLU6hMCjMI75M1A2tKUQC')).toBeNull();
    expect(playRequestBody('not a uri')).toBeNull();
    expect(playRequestBody('')).toBeNull();
  });
});

describe('playFailureMessage', () => {
  it('names the Premium wall and the preview way round it', () => {
    expect(playFailureMessage(403, false)).toMatch(/needs Premium.*Preview/);
    expect(playFailureMessage(403, null)).toMatch(/may not have it/);
    expect(playFailureMessage(404, true)).toMatch(/could not find that player/);
    expect(playFailureMessage(401, true)).toMatch(/expired/);
  });
});
