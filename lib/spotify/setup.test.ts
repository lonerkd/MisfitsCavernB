import { describe, expect, it } from 'vitest';
import { spotifyClientId, spotifyRedirectToRegister, spotifySetupGuidance } from './setup';

describe('spotifyClientId', () => {
  it('a real id stands, trimmed', () => {
    expect(spotifyClientId('  abc123  ')).toBe('abc123');
  });
  it('missing, blank and the .env.example placeholder are unconfigured', () => {
    expect(spotifyClientId(undefined)).toBeNull();
    expect(spotifyClientId('')).toBeNull();
    expect(spotifyClientId('   ')).toBeNull();
    expect(spotifyClientId('your-spotify-client-id')).toBeNull();
  });
});

describe('spotify setup guidance', () => {
  it('names the env var, the exact redirect URI and the allowlist', () => {
    const g = spotifySetupGuidance(undefined);
    expect(g).toContain('NEXT_PUBLIC_SPOTIFY_CLIENT_ID');
    expect(g).toContain('https://misfits-cavern-b.vercel.app/auth/spotify-callback');
    expect(g).toContain('User Management');
    expect(g).toContain('no secret');
  });
  it('a configured https origin is the redirect to register; junk is not', () => {
    expect(spotifyRedirectToRegister('https://misfitscavern.com/')).toBe('https://misfitscavern.com/auth/spotify-callback');
    expect(spotifyRedirectToRegister('http://misfitscavern.com')).toContain('misfits-cavern-b.vercel.app');
    expect(spotifyRedirectToRegister('not a url')).toContain('misfits-cavern-b.vercel.app');
  });
});
