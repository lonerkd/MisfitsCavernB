import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const rpc = vi.fn(async () => ({ data: { ok: true, user_id: 'u1', channel_id: 'c1', channel_name: 'general' }, error: null }));
vi.mock('@/lib/google/server', () => ({
  adminClient: () => ({ rpc, from: () => ({ select: () => ({ not: async () => ({ data: [{ discord_channel_id: '200001' }, { discord_channel_id: '200001' }], error: null }) }) }) }),
}));

const SECRET = 'r'.repeat(40);
const req = (method: string, auth: string | null, body?: object) =>
  new NextRequest('https://misfitscavern.com/api/discord/relay', { method, headers: auth ? { authorization: auth } : {}, body: body ? JSON.stringify(body) : undefined });

describe('discord relay', () => {
  beforeEach(() => { vi.stubEnv('DISCORD_RELAY_SECRET', SECRET); rpc.mockClear(); });

  it('refuses anyone without the bot’s secret, and posts nothing', async () => {
    const { POST, GET } = await import('./route');
    expect((await POST(req('POST', null, {}))).status).toBe(401);
    expect((await POST(req('POST', 'Bearer wrong', {}))).status).toBe(401);
    expect((await GET(req('GET', `Bearer ${'x'.repeat(40)}`))).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('refuses a short secret even when it matches', async () => {
    vi.stubEnv('DISCORD_RELAY_SECRET', 'short');
    const { POST } = await import('./route');
    expect((await POST(req('POST', 'Bearer short', {}))).status).toBe(401);
  });

  it('posts a message from the bot as the linked person', async () => {
    const { POST } = await import('./route');
    const res = await POST(req('POST', `Bearer ${SECRET}`, { discordUserId: '100001', discordChannelId: '200001', content: 'hi' }));
    expect(await res.json()).toEqual({ ok: true });
    expect(rpc).toHaveBeenCalledWith('discord_post', { p_discord_user: '100001', p_discord_channel: '200001', p_content: 'hi' });
    expect((await POST(req('POST', `Bearer ${SECRET}`, { discordUserId: 'x', discordChannelId: '200001', content: 'hi' }))).status).toBe(400);
  });

  it('lists the connected Discord channels once each', async () => {
    const { GET } = await import('./route');
    expect(await (await GET(req('GET', `Bearer ${SECRET}`))).json()).toEqual({ ok: true, channels: ['200001'] });
  });
});
