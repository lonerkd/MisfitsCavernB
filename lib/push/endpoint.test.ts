import { describe, it, expect } from 'vitest';
import { request } from 'node:https';
import { isLocalStack, pushAgent, pushEndpointAllowed } from './endpoint';

describe('push endpoint guard', () => {
  it('refuses internal, non-https and odd-port addresses', async () => {
    for (const bad of [
      'http://example.com/x', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://169.254.169.254/latest', 'https://10.0.0.5/x',
      'https://localhost/x', 'https://example.com:8443/x', 'https://user:pass@example.com/x', 'not a url',
    ]) expect(await pushEndpointAllowed(bad), bad).toBe(false);
  });

  it('allows a public https address', async () => {
    expect(await pushEndpointAllowed('https://93.184.215.14/push/abc')).toBe(true);
  });

  it('refuses on the socket a name that resolves to this machine', async () => {
    const error = await new Promise<Error>((resolve) => {
      request('https://localhost:443/x', { agent: pushAgent }).on('error', resolve).end();
    });
    expect(error.message).toMatch(/Refused an internal address/);
  });

  it('knows a local stack from a hosted one', () => {
    expect(isLocalStack('http://127.0.0.1:54321')).toBe(true);
    expect(isLocalStack('http://localhost:54321')).toBe(true);
    expect(isLocalStack('https://abc.supabase.co')).toBe(false);
    expect(isLocalStack('http://127.0.0.1.evil.example')).toBe(false);
  });
});
