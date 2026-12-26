import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { z } from 'zod';
import '../validation';
import { videoEmbed } from '../studio/media-kind';
import { spotifyEmbedSrc } from '../spotify/refs';

const require = createRequire(import.meta.url);
type Rule = { source: string; headers: { key: string; value: string }[] };
const config = require('../../next.config.js') as { poweredByHeader: boolean; headers: () => Promise<Rule[]>; reportOnlyCsp: (url?: string) => string; enforcedScriptPolicy: (env: { dev?: boolean; preview?: boolean }) => string[] };
const sources = (policy: string, name: string) => policy.split('; ').find((d) => d.startsWith(`${name} `))?.split(' ').slice(1) ?? [];

const headerOf = (rule: Rule, key: string) => rule.headers.find((h) => h.key === key)?.value;

describe('security headers', () => {
  it('sends no X-Powered-By', () => expect(config.poweredByHeader).toBe(false));

  it('the report-only script policy names every host the browser itself calls', async () => {
    const [app] = await config.headers();
    const policy = headerOf(app, 'Content-Security-Policy-Report-Only') ?? '';
    const directive = (name: string) => policy.split('; ').find((d) => d.startsWith(`${name} `))?.split(' ') ?? [];
    // Spotify's Web Playback SDK (lib/os/SpotifyContext), the weather view and the leaked-password check.
    expect(directive('script-src')).toContain('https://sdk.scdn.co');
    expect(directive('frame-src')).toContain('https://sdk.scdn.co');
    for (const host of ['https://api.open-meteo.com', 'https://api.pwnedpasswords.com', 'wss://*.spotify.com']) expect(directive('connect-src')).toContain(host);
  });

  it('names the Supabase project it was built for, in the scheme that project speaks', () => {
    const local = sources(config.reportOnlyCsp('http://127.0.0.1:54321'), 'connect-src');
    expect(local).toEqual(expect.arrayContaining(['http://127.0.0.1:54321', 'ws://127.0.0.1:54321']));
    const hosted = sources(config.reportOnlyCsp('https://abc.supabase.co/'), 'connect-src');
    expect(hosted).toEqual(expect.arrayContaining(['https://abc.supabase.co', 'wss://abc.supabase.co']));
    expect(sources(config.reportOnlyCsp(), 'connect-src')).toContain('wss://fxsryglwpwcqkfjljbrm.supabase.co');
  });

  it('keeps zod from probing eval, which the policy would report', () => expect(z.config().jitless).toBe(true));

  it('lets every player the app embeds into a frame', () => {
    const frames = sources(config.reportOnlyCsp(), 'frame-src');
    const embedded = [
      videoEmbed('https://youtu.be/dQw4w9WgXcQ')?.src,
      videoEmbed('https://vimeo.com/76979871')?.src,
      videoEmbed('https://drive.google.com/file/d/1abcdefghijkl/view')?.src,
      spotifyEmbedSrc({ kind: 'track', id: '4uLU6hMCjMI75M1A2tKUQC' }),
    ];
    for (const src of embedded) expect(frames).toContain(new URL(src as string).origin);
  });

  // Google, Geoapify and the rest are called by the server; a map is a link, not a frame. A host comes back with its evidence.
  it('lists no host the browser never loads', () => {
    const policy = config.reportOnlyCsp();
    for (const host of ['googleapis.com', 'www.google.com', 'maps.google.com', 'openstreetmap.org', 'www.youtube.com', 'blob:']) expect(policy).not.toContain(host);
  });

  it('allows eval only for the dev server, and the Vercel toolbar only on previews', () => {
    const of = (env: { dev?: boolean; preview?: boolean }) => config.enforcedScriptPolicy(env).join('; ');
    expect(of({})).not.toMatch(/unsafe-eval|vercel\.live/);
    expect(sources(of({ dev: true }), 'script-src')).toContain("'unsafe-eval'");
    expect(sources(of({ preview: true }), 'frame-src')).toContain('https://vercel.live');
  });

  it('every page carries the baseline; only the share pages may be framed by others', async () => {
    const [app, share] = await config.headers();
    for (const rule of [app, share]) {
      expect(headerOf(rule, 'Strict-Transport-Security')).toMatch(/max-age=\d{8,}/);
      expect(headerOf(rule, 'X-Content-Type-Options')).toBe('nosniff');
      expect(headerOf(rule, 'Referrer-Policy')).toBe('strict-origin-when-cross-origin');
      expect(headerOf(rule, 'Content-Security-Policy')).toContain("object-src 'none'");
    }
    expect(headerOf(app, 'Content-Security-Policy')).toContain("frame-ancestors 'self'");
    expect(headerOf(app, 'X-Frame-Options')).toBe('SAMEORIGIN');
    expect(headerOf(share, 'Content-Security-Policy')).not.toContain('frame-ancestors');
    expect(headerOf(share, 'X-Frame-Options')).toBeUndefined();
    // Both policies report to the same place. Connections only report: enforcing them would break the delivery file check.
    for (const rule of [app, share]) {
      const ro = headerOf(rule, 'Content-Security-Policy-Report-Only') ?? '';
      expect(ro).toContain("script-src 'self'");
      expect(ro).toContain('report-uri /api/csp-report');
      const enforced = headerOf(rule, 'Content-Security-Policy') ?? '';
      expect(sources(enforced, 'script-src')).toEqual(["'self'", "'unsafe-inline'", 'https://sdk.scdn.co']);
      expect(sources(enforced, 'frame-src')).toEqual(sources(ro, 'frame-src'));
      expect(sources(enforced, 'worker-src')).toEqual(["'self'"]);
      expect(sources(enforced, 'report-uri')).toEqual(['/api/csp-report']);
      expect(enforced).not.toContain('connect-src');
    }
    // Camera, microphone and fullscreen stay usable: voice rooms, capture and video embeds need them.
    expect(headerOf(app, 'Permissions-Policy')).not.toMatch(/camera|microphone|fullscreen/);
  });
});
