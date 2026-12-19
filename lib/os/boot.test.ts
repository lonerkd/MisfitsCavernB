// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// A controllable stand-in for the Supabase client: each test decides how the
// auth server and the profiles table behave (slow, failing, or healthy).
const { auth, profileLookup } = vi.hoisted(() => ({
  auth: { getUser: vi.fn(), getSession: vi.fn(), onAuthStateChange: vi.fn() },
  profileLookup: vi.fn(),
}));

vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    auth,
    rpc: async () => ({ data: [{ is_admin: false }], error: null }),
    from: (table: string) => {
      if (table === 'profiles') {
        return { select: () => ({ eq: () => ({ maybeSingle: profileLookup }) }) };
      }
      // projects: an empty list keeps loadProjects() trivial.
      return { select: () => ({ order: async () => ({ data: [], error: null }) }) };
    },
  },
}));
vi.mock('@/lib/supabase/audit', () => ({ logAuditAction: vi.fn() }));
vi.mock('./sync', () => ({
  syncActiveProject: vi.fn(),
  syncProjectList: vi.fn(),
  teardownSync: vi.fn(),
}));
vi.mock('./queries', () => ({ fetchProjectDetails: vi.fn() }));

import { bootOS, osHydrateSession, osAdoptSession, projectToAdopt } from './boot';
import { logAuditAction } from '@/lib/supabase/audit';
import { osState } from './store';

const USER = { id: 'user-1', email: 'sam@example.com' };
const session = { data: { session: { user: USER } }, error: null };
const networkError = { data: { user: null }, error: new Error('Failed to fetch') };

beforeEach(() => {
  auth.getUser.mockReset();
  auth.getSession.mockReset();
  profileLookup.mockReset();
  osState().setSession({ status: 'resolving', userId: null, user: null, email: null });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('osHydrateSession — a signed-in user is never demoted to anon', () => {
  it('stays authed when the profile row cannot be read (network failure)', async () => {
    auth.getUser.mockResolvedValue({ data: { user: USER }, error: null });
    profileLookup.mockResolvedValue({ data: null, error: new Error('Failed to fetch') });

    await expect(osHydrateSession()).resolves.toBe(true);

    const s = osState().session;
    expect(s.status).toBe('authed');
    expect(s.userId).toBe(USER.id);
    expect(s.user?.username).toBe('sam');
    expect(profileLookup).toHaveBeenCalledTimes(3);
  });

  it('retries a transient profile failure and uses the real profile', async () => {
    auth.getUser.mockResolvedValue({ data: { user: USER }, error: null });
    profileLookup
      .mockResolvedValueOnce({ data: null, error: new Error('Failed to fetch') })
      .mockResolvedValueOnce({ data: { id: USER.id, username: 'samwise', email: USER.email }, error: null });

    await osHydrateSession();

    expect(osState().session.status).toBe('authed');
    expect(osState().session.user?.username).toBe('samwise');
    expect(profileLookup).toHaveBeenCalledTimes(2);
  });

  it('falls back to the local session when the auth server errors', async () => {
    auth.getUser.mockResolvedValue(networkError);
    auth.getSession.mockResolvedValue(session);
    profileLookup.mockResolvedValue({ data: { id: USER.id, username: 'sam' }, error: null });

    await osHydrateSession();

    expect(osState().session.status).toBe('authed');
    expect(osState().session.userId).toBe(USER.id);
  });

  it('does not wait forever on a hanging auth server', async () => {
    vi.useFakeTimers();
    auth.getUser.mockReturnValue(new Promise(() => {})); // never settles
    auth.getSession.mockResolvedValue(session);
    profileLookup.mockResolvedValue({ data: { id: USER.id, username: 'sam' }, error: null });

    const hydrated = osHydrateSession();
    await vi.advanceTimersByTimeAsync(8000);

    await expect(hydrated).resolves.toBe(true);
    expect(osState().session.status).toBe('authed');
  });

  it('reports no user when there is genuinely no session', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: null });
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

    await expect(osHydrateSession()).resolves.toBe(false);
    expect(profileLookup).not.toHaveBeenCalled();
  });
});

describe('osAdoptSession — sign-in never waits on the network', () => {
  it('marks the store authed immediately, even while the profile lookup hangs', () => {
    profileLookup.mockReturnValue(new Promise(() => {})); // never settles

    osAdoptSession({ id: USER.id, email: USER.email });

    const s = osState().session;
    expect(s.status).toBe('authed');
    expect(s.userId).toBe(USER.id);
    expect(s.user?.username).toBe('sam');
  });

  it('upgrades to the real profile once it loads in the background', async () => {
    profileLookup.mockResolvedValue({ data: { id: USER.id, username: 'samwise' }, error: null });

    osAdoptSession({ id: USER.id, email: USER.email });
    await vi.waitFor(() => expect(osState().session.user?.username).toBe('samwise'));
    await vi.waitFor(() => expect(osState().project.status).toBe('ready'));
  });
});

describe('bootOS — every page opens signed in without waiting on the network', () => {
  // bootOS runs once per module instance, so each case loads a fresh copy.
  async function freshBoot() {
    vi.resetModules();
    const boot = await import('./boot');
    const { osState: freshState } = await import('./store');
    return { bootOS: boot.bootOS, state: freshState };
  }

  it('is authed from the local session even while the auth server hangs', async () => {
    auth.getSession.mockResolvedValue(session);
    auth.getUser.mockReturnValue(new Promise(() => {})); // never settles
    profileLookup.mockReturnValue(new Promise(() => {}));
    const { bootOS, state } = await freshBoot();

    await bootOS();

    expect(state().session.status).toBe('authed');
    expect(state().session.userId).toBe(USER.id);
  });

  it('keeps the session when the background check fails for network reasons', async () => {
    auth.getSession.mockResolvedValue(session);
    auth.getUser.mockResolvedValue({ data: { user: null }, error: Object.assign(new Error('Failed to fetch'), { status: 0 }) });
    profileLookup.mockResolvedValue({ data: { id: USER.id, username: 'sam' }, error: null });
    const { bootOS, state } = await freshBoot();

    await bootOS();
    await new Promise((r) => setTimeout(r, 0));

    expect(state().session.status).toBe('authed');
  });

  it('signs the client out when the auth server rejects the session', async () => {
    auth.getSession.mockResolvedValue(session);
    auth.getUser.mockResolvedValue({ data: { user: null }, error: Object.assign(new Error('invalid JWT'), { status: 401 }) });
    profileLookup.mockReturnValue(new Promise(() => {}));
    const { bootOS, state } = await freshBoot();

    await bootOS();
    await vi.waitFor(() => expect(state().session.status).toBe('anon'));
  });

  it('does not sign out a fresh sign-in when the stale session boot adopted is rejected', async () => {
    // Boot adopts a stale stored session (token A) and starts its background
    // check; before the check lands, the user signs in again and the live
    // session is a different one (token B). The stale session's rejection
    // must not demote the fresh one — that demotion is what stranded the
    // sign-in page: authed in the browser, anon in the store, no redirect.
    const stale = { data: { session: { user: USER, access_token: 'token-a' } }, error: null };
    const fresh = { data: { session: { user: USER, access_token: 'token-b' } }, error: null };
    auth.getSession.mockResolvedValueOnce(stale).mockResolvedValue(fresh);
    auth.getUser.mockResolvedValue({ data: { user: null }, error: Object.assign(new Error('invalid JWT'), { status: 401 }) });
    profileLookup.mockResolvedValue({ data: { id: USER.id, username: 'sam' }, error: null });
    const { bootOS, state } = await freshBoot();

    await bootOS();
    // The guard re-reads the live session before deciding; let it settle.
    await vi.waitFor(() => expect(auth.getSession).toHaveBeenCalledTimes(2));
    await new Promise((r) => setTimeout(r, 10));

    expect(state().session.status).toBe('authed');
    expect(state().session.userId).toBe(USER.id);
  });

  it('is anon when there is no stored session', async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    const { bootOS, state } = await freshBoot();

    await bootOS();

    expect(state().session.status).toBe('anon');
    expect(auth.getUser).not.toHaveBeenCalled();
  });
});

describe('projectToAdopt — a switch in another pane or tab lands here', () => {
  const list = [{ id: 'p1' }, { id: 'p2' }] as never[];
  it('adopts a known project that is not already active', () => {
    expect(projectToAdopt(list, 'p1', 'p2')).toMatchObject({ id: 'p2' });
    expect(projectToAdopt(list, null, 'p1')).toMatchObject({ id: 'p1' });
  });
  it('never adopts the already-active project, a removal, or an unknown id', () => {
    expect(projectToAdopt(list, 'p1', 'p1')).toBeNull();
    expect(projectToAdopt(list, 'p1', null)).toBeNull();
    expect(projectToAdopt(list, 'p1', 'gone')).toBeNull();
    expect(projectToAdopt([], 'p1', 'p2')).toBeNull();
  });
});

describe('bootOS — the SIGNED_IN Supabase repeats for the same session', () => {
  it('reads the account once and logs one sign-in, however often SIGNED_IN comes back', async () => {
    const signedIn = { user: { ...USER, last_sign_in_at: '2026-12-19T09:00:00Z' } };
    let onChange!: (event: string, s: unknown) => Promise<void>;
    auth.onAuthStateChange.mockImplementation((cb: typeof onChange) => { onChange = cb; return { data: { subscription: { unsubscribe() {} } } }; });
    auth.getSession.mockResolvedValue({ data: { session: signedIn }, error: null });
    auth.getUser.mockResolvedValue({ data: { user: USER }, error: null });
    profileLookup.mockResolvedValue({ data: { id: USER.id, username: 'sam' }, error: null });
    localStorage.clear();
    vi.mocked(logAuditAction).mockClear();

    await bootOS();
    await new Promise((r) => setTimeout(r, 0));
    await onChange('INITIAL_SESSION', signedIn);
    const reads = profileLookup.mock.calls.length;
    await onChange('SIGNED_IN', signedIn);
    await onChange('SIGNED_IN', signedIn);
    await onChange('TOKEN_REFRESHED', signedIn);

    expect(profileLookup.mock.calls.length).toBe(reads);
    expect(logAuditAction).toHaveBeenCalledTimes(1);
  });
});
