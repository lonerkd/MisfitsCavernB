import { describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
type Rule = { source: string; headers: { key: string; value: string }[] };
const config = require('../../next.config.js') as { poweredByHeader: boolean; headers: () => Promise<Rule[]> };

const headerOf = (rule: Rule, key: string) => rule.headers.find((h) => h.key === key)?.value;

describe('security headers', () => {
  it('sends no X-Powered-By', () => expect(config.poweredByHeader).toBe(false));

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
    // The script policy only reports (stage one of 3.81): it must never be the enforcing header.
    for (const rule of [app, share]) {
      const ro = headerOf(rule, 'Content-Security-Policy-Report-Only') ?? '';
      expect(ro).toContain("script-src 'self'");
      expect(ro).toContain('report-uri /api/csp-report');
      expect(headerOf(rule, 'Content-Security-Policy')).not.toContain('script-src');
    }
    // Camera, microphone and fullscreen stay usable: voice rooms, capture and video embeds need them.
    expect(headerOf(app, 'Permissions-Policy')).not.toMatch(/camera|microphone|fullscreen/);
  });
});
