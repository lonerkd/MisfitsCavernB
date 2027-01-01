import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

// The proxy's redirects: the sign-in gate, non-admins sent home, and the old addresses of the home page answered here in one step.
const state = vi.hoisted(() => ({ user: null as null | { id: string }, admin: false, refresh: false }));
vi.mock('@supabase/ssr', () => ({
  createServerClient: (_u: string, _k: string, opts: { cookies: { setAll: (c: { name: string; value: string; options: object }[]) => void } }) => ({
    auth: {
      getUser: async () => {
        if (state.refresh) opts.cookies.setAll([{ name: 'sb-token', value: 'fresh', options: {} }]);
        return { data: { user: state.user } };
      },
    },
    rpc: async () => ({ data: [{ is_admin: state.admin }] }),
  }),
}));

import { proxy } from '../proxy';

const go = (path: string) => proxy(new NextRequest(`http://app.test${path}`));
const target = (r: Response) => r.headers.get('location')?.replace('http://app.test', '') ?? null;

beforeEach(() => {
  state.user = { id: 'u1' }; state.admin = false; state.refresh = false;
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://supabase.test');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
});

describe('proxy redirects', () => {
  it('sends the old home addresses home in one step', async () => {
    expect(target(await go('/community'))).toBe('/');
    expect(target(await go('/today'))).toBe('/');
    expect(target(await go('/hub'))).toBe('/#updates');
  });

  it('keeps the query the share sheet arrives with', async () => {
    expect(target(await go('/today?text=hello'))).toBe('/?text=hello');
    expect(target(await go('/hub?x=1'))).toBe('/?x=1#updates');
  });

  it('leaves hub posts where they are and lets the old help address redirect itself', async () => {
    expect(target(await go('/hub/help'))).toBeNull();
    expect(target(await go('/hub/abc'))).toBeNull();
  });

  it('sends Sound and the bare world page into the Studio in one step', async () => {
    expect(target(await go('/soundtrack'))).toBe('/studio?tab=library&section=sound');
    expect(target(await go('/soundtrack?tab=scenes'))).toBe('/studio?tab=library&section=sound&sound=scenes');
    expect(target(await go('/soundtrack?tab=nonsense&project=p1'))).toBe('/studio?tab=library&section=sound&project=p1');
    expect(target(await go('/projects/abc/world'))).toBe('/studio?project=abc&tab=story&view=world');
    expect(target(await go('/projects/abc/pitch'))).toBe('/studio?project=abc&tab=library&section=pitch');
  });

  it('still asks a signed-out visitor to sign in first', async () => {
    state.user = null;
    expect(target(await go('/community'))).toBe('/auth?redirect=%2Fcommunity');
    expect(target(await go('/studio'))).toBe('/auth?redirect=%2Fstudio');
    expect(target(await go('/soundtrack?tab=search'))).toBe('/auth?redirect=%2Fsoundtrack%3Ftab%3Dsearch');
    expect(target(await go('/projects/abc/world?from=hub'))).toBe('/auth?redirect=%2Fprojects%2Fabc%2Fworld%3Ffrom%3Dhub');
    expect(target(await go('/projects/abc/pitch?from=hub'))).toBe('/auth?redirect=%2Fprojects%2Fabc%2Fpitch%3Ffrom%3Dhub');
  });

  it('keeps the deep link’s query in the sign-in redirect, like the in-app gate does', async () => {
    state.user = null;
    expect(target(await go('/studio?tab=production&view=cast')))
      .toBe('/auth?redirect=%2Fstudio%3Ftab%3Dproduction%26view%3Dcast');
    expect(target(await go('/projects/abc?from=share'))).toBe('/auth?redirect=%2Fprojects%2Fabc%3Ffrom%3Dshare');
  });

  it('sends a member who opens an admin screen straight home, and lets an admin in', async () => {
    expect(target(await go('/admin/users'))).toBe('/');
    state.admin = true;
    expect(target(await go('/admin/users'))).toBeNull();
  });

  it('a redirect carries the session cookie the auth check just refreshed', async () => {
    state.refresh = true;
    const res = await go('/community');
    expect(res.cookies.get('sb-token')?.value).toBe('fresh');
  });

  it('answers a scanner\'s probe with a bare 404 before any auth work', async () => {
    for (const p of ['/.env', '/.git/config', '/wp-login.php', '/backup.sql']) {
      const res = await go(p);
      expect(res.status, p).toBe(404);
      expect(res.headers.get('location'), p).toBeNull();
    }
  });

  it('gives a signed-out caller of a signed-in API a 401, not a sign-in page', async () => {
    state.user = null;
    for (const p of ['/api/links?url=x', '/api/references/search?q=rain', '/api/references/videos?q=rain']) {
      const res = await go(p);
      expect(res.status, p).toBe(401);
    }
    state.user = { id: 'u1' };
    expect((await go('/api/references/search?q=rain')).status).toBe(200);
  });
});
