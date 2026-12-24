import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ user: { id: 'u1' } as { id: string } | null }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: mocks.user }, error: null }) } }) }));

const HOOK = 'https://discord.com/api/webhooks/1/abc';
const send = async (body: unknown, token: string | null = 't') => {
  const { POST } = await import('./route');
  return POST(new NextRequest('http://localhost/api/discord/test', {
    method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
  }));
};

describe('discord webhook test route', () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 200 }));
  beforeEach(() => {
    mocks.user = { id: 'u1' };
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost:54321');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
  });

  it('refuses a caller with no token or no account, fetching nothing', async () => {
    expect((await send({ webhookUrl: HOOK }, null)).status).toBe(401);
    mocks.user = null;
    expect((await send({ webhookUrl: HOOK })).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses an address that is not a Discord webhook, fetching nothing', async () => {
    expect((await send({ webhookUrl: 'http://169.254.169.254/latest' })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reads a real webhook without following a redirect', async () => {
    expect(await (await send({ webhookUrl: HOOK })).json()).toEqual({ ok: true });
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'GET', redirect: 'error' });
  });
});
