import { describe, expect, it, vi, beforeEach } from 'vitest';
import { generateKeyPairSync, sign } from 'node:crypto';
import { NextRequest } from 'next/server';

vi.mock('next/server', async (orig) => ({ ...(await orig<typeof import('next/server')>()), after: vi.fn() }));
vi.mock('@/lib/google/server', () => ({ adminClient: () => ({ rpc: async () => ({ data: { ok: true, user_id: 'u1', channel_id: 'c1', channel_name: 'general' }, error: null }) }), accessFor: vi.fn(), ACCESS_MESSAGE: { failed: { error: 'x' } } }));

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const publicHex = (publicKey.export({ format: 'der', type: 'spki' }) as Buffer).subarray(12).toString('hex');

const send = async (body: object, { forge = false, age = 0 } = {}) => {
  const { POST } = await import('./route');
  const raw = JSON.stringify(body);
  const ts = String(Math.floor(Date.now() / 1000) - age);
  const sig = sign(null, Buffer.from(ts + (forge ? '{}' : raw)), privateKey).toString('hex');
  return POST(new NextRequest('https://misfitscavern.com/api/discord/interactions', { method: 'POST', body: raw, headers: { 'x-signature-ed25519': sig, 'x-signature-timestamp': ts } }));
};

describe('discord interactions', () => {
  beforeEach(() => { vi.stubEnv('DISCORD_PUBLIC_KEY', publicHex); });

  it('refuses anything Discord did not sign', async () => {
    expect((await send({ type: 1 }, { forge: true })).status).toBe(401);
  });

  it('refuses a signed request older than five minutes', async () => {
    expect((await send({ type: 1 }, { age: 600 })).status).toBe(401);
  });

  it('answers Discord’s ping', async () => {
    const res = await send({ type: 1 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ type: 1 });
  });

  it('posts a /post into the Lounge', async () => {
    const res = await send({ type: 2, channel_id: '200001', member: { user: { id: '100001' } }, data: { name: 'post', options: [{ name: 'text', value: 'hi' }] } });
    expect((await res.json()).data.content).toContain('Posted to #general in the Lounge');
  });
});
