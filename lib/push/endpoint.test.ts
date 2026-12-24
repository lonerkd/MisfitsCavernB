import { describe, it, expect, vi, afterEach } from 'vitest';
import type { lookup } from 'node:dns/promises';
import webpush from 'web-push';
import { Agent, request } from 'node:https';
import { guardedLookup } from '@/lib/integrations/safe-fetch';
import { allowedPushEndpoint, guardedSend, isLocalStack, newPushAgent } from './endpoint';

const publicDns = (async () => [{ address: '93.184.215.14', family: 4 }]) as unknown as typeof lookup;
const sub = (endpoint: string) => ({ endpoint, keys: { p256dh: 'p', auth: 'a' } });

describe('push endpoint guard', () => {
  it('refuses internal, non-https and odd-port addresses', async () => {
    for (const bad of [
      'http://example.com/x', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://169.254.169.254/latest', 'https://10.0.0.5/x',
      'https://localhost/x', 'https://example.com:8443/x', 'https://user:pass@example.com/x', 'not a url',
    ]) expect(await allowedPushEndpoint(bad), bad).toBeNull();
  });

  it('allows a public https address', async () => {
    expect(await allowedPushEndpoint('https://93.184.215.14/push/abc')).toBe('https://93.184.215.14/push/abc');
  });

  it('refuses on the socket a name that resolves to this machine', async () => {
    const error = await new Promise<Error>((resolve) => {
      request('https://localhost:443/x', { agent: newPushAgent() }).on('error', resolve).end();
    });
    expect(error.message).toMatch(/Refused an internal address/);
  });

  it('refuses a host the two URL parsers read differently, though its name resolves publicly', async () => {
    for (const bad of ['https://127.0.0.1%2eexample.com/x', 'https://169.254.169.254%2eexample.com/x', 'https://127.0.0.1;.example.com/x']) {
      const passed = await allowedPushEndpoint(bad, publicDns);
      // Either refused, or rewritten so that web-push's parser sees the same public name.
      if (passed) expect(new URL(passed).hostname, bad).toMatch(/\.example\.com$/);
      expect(passed ?? '', bad).not.toMatch(/[%;]/);
    }
    expect(await allowedPushEndpoint('https://127.0.0.1;.example.com/x', publicDns)).toBeNull();
  });

  describe('sending', () => {
    afterEach(() => { vi.restoreAllMocks(); });

    it('never hands a refused address to web-push', async () => {
      const spy = vi.spyOn(webpush, 'sendNotification').mockResolvedValue({ statusCode: 201, body: '', headers: {} });
      await expect(guardedSend(sub('https://127.0.0.1;.example.com/x'), 'x', {}, false, publicDns)).rejects.toThrow('Refused push endpoint');
      expect(spy).not.toHaveBeenCalled();
    });

    it('gives web-push the checked address and the guarded socket', async () => {
      const spy = vi.spyOn(webpush, 'sendNotification').mockResolvedValue({ statusCode: 201, body: '', headers: {} });
      await guardedSend(sub('https://PUSH.example.com/x'), 'x', { TTL: 1 }, false, publicDns);
      expect(spy).toHaveBeenCalledWith(sub('https://push.example.com/x'), 'x', { TTL: 1, agent: expect.any(Agent) });
      expect((spy.mock.calls[0][2]?.agent as Agent).options.lookup).toBe(guardedLookup);
    });
  });

  it('knows a local stack from a hosted one', () => {
    expect(isLocalStack('http://127.0.0.1:54321')).toBe(true);
    expect(isLocalStack('http://localhost:54321')).toBe(true);
    expect(isLocalStack('https://abc.supabase.co')).toBe(false);
    expect(isLocalStack('http://127.0.0.1.evil.example')).toBe(false);
  });
});
