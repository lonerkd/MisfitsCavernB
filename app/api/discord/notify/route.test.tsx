import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({ canPost: true, suspended: false, user: { id: 'u1' } as { id: string } | null }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser: async () => ({ data: { user: mocks.user }, error: null }) } }) }));
vi.mock('@/lib/supabase/discord', () => ({
  canPostChannel: async () => mocks.canPost,
  isSuspended: async () => mocks.suspended,
  getChannelWebhookUrl: async () => 'https://discord.com/api/webhooks/1/abc',
  getUsername: async () => 'sam',
}));

const send = async () => {
  const { POST } = await import('./route');
  return POST(new NextRequest('http://localhost/api/discord/notify', {
    method: 'POST', headers: { authorization: 'Bearer t', 'content-type': 'application/json' },
    body: JSON.stringify({ channelId: '11111111-1111-4111-8111-111111111111', content: '@everyone hi' }),
  }));
};

describe('discord notify', () => {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 204 }));
  beforeEach(() => {
    Object.assign(mocks, { canPost: true, suspended: false, user: { id: 'u1' } });
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost:54321');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service');
  });

  it('refuses someone who may not post, and a suspended account, sending nothing', async () => {
    mocks.canPost = false;
    expect((await send()).status).toBe(403);
    Object.assign(mocks, { canPost: true, suspended: true });
    expect((await send()).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('pings nobody, follows no redirect and gives up in time', async () => {
    expect((await send()).status).toBe(200);
    const init = fetchMock.mock.calls[0][1];
    expect(JSON.parse(init.body as string).allowed_mentions).toEqual({ parse: [] });
    expect(init.redirect).toBe('error');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
});
