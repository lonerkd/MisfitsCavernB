import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';

const calls: { op: string; table: string; payload?: unknown; id?: string }[] = [];
let existing: { id: string; discord_username: string | null } | null = null;

vi.mock('./client', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: existing, error: null }) }) }),
      insert: (payload: unknown) => {
        calls.push({ op: 'insert', table, payload });
        if (table === 'project_crew') return { select: () => ({ single: async () => ({ data: { id: 'crew-row' }, error: null }) }) };
        return Promise.resolve({ error: null });
      },
      update: (payload: unknown) => ({
        eq: async (_col: string, id: string) => { calls.push({ op: 'update', table, payload, id }); return { error: null }; },
      }),
    }),
  },
}));
vi.mock('./activity', () => ({ logActivity: vi.fn() }));

import { logActivity } from './activity';
import { buildProfileFields, ensureProfile, inviteToCrew, liveProjectCount } from './profiles';

function session(over: Record<string, unknown> = {}): Session {
  return { user: { id: 'u1', email: 'maya.k@example.com', user_metadata: {}, identities: [], ...over } } as unknown as Session;
}

const discord = {
  provider: 'discord',
  identity_data: { id: 'd9', username: 'mayak', global_name: 'Maya K', avatar_url: 'https://cdn.test/a.png' },
};

describe('buildProfileFields', () => {
  it('prefers the Discord display name and avatar', () => {
    const f = buildProfileFields(session({ identities: [discord] }));
    expect(f).toMatchObject({ id: 'u1', username: 'Maya K', avatar_url: 'https://cdn.test/a.png', discord_id: 'd9', discord_username: 'mayak' });
  });

  it('takes a Google account\'s name and picture, with no Discord details', () => {
    const google = { provider: 'google', identity_data: { sub: 'g1', email: 'maya.k@example.com' } };
    const f = buildProfileFields(session({
      identities: [google],
      user_metadata: { full_name: 'Maya Kowalski', name: 'Maya Kowalski', avatar_url: 'https://lh3.test/p.jpg' },
    }));
    expect(f).toMatchObject({ username: 'Maya Kowalski', avatar_url: 'https://lh3.test/p.jpg', discord_id: null, discord_username: null });
  });

  it('falls back to the email name, then "user"', () => {
    expect(buildProfileFields(session()).username).toBe('maya.k');
    expect(buildProfileFields(session({ email: undefined })).username).toBe('user');
  });

  it('starts the profile open, with no Discord details for an email account', () => {
    const f = buildProfileFields(session());
    expect(f).toMatchObject({ status: 'OPEN', discord_id: null, avatar_url: null });
  });
});

describe('inviteToCrew', () => {
  beforeEach(() => { calls.length = 0; vi.mocked(logActivity).mockClear(); });

  it('records the invitation as project activity after inserting crew', async () => {
    await inviteToCrew('project-1', 'user-2', 'contributor');

    expect(calls).toContainEqual(expect.objectContaining({ op: 'insert', table: 'project_crew' }));
    expect(logActivity).toHaveBeenCalledWith('invited a crew member as crew', 'project', 'project-1');
  });

  it('files the permission tier and the craft in their own columns (a craft in the tier column is refused by the database)', async () => {
    await inviteToCrew('project-1', 'user-2', 'viewer', 'Sound designer');
    const row = (calls.find((c) => c.op === 'insert' && c.table === 'project_crew')!.payload as Array<Record<string, unknown>>)[0];
    expect(row).toMatchObject({ role: 'viewer', craft: 'Sound designer', status: 'pending' });
    expect(logActivity).toHaveBeenCalledWith('invited a crew member as Sound designer', 'project', 'project-1');
  });

  it('writes no craft column when none was chosen', async () => {
    await inviteToCrew('project-1', 'user-2', 'contributor', null);
    const row = (calls.find((c) => c.op === 'insert' && c.table === 'project_crew')!.payload as Array<Record<string, unknown>>)[0];
    expect('craft' in row).toBe(false);
  });
});

describe('ensureProfile', () => {
  beforeEach(() => { calls.length = 0; existing = null; vi.mocked(logActivity).mockClear(); });

  it('creates the profile on first sign-in', async () => {
    await ensureProfile(session());
    expect(calls).toEqual([expect.objectContaining({ op: 'insert', table: 'profiles' })]);
  });

  it('adds Discord details to a profile that lacks them', async () => {
    existing = { id: 'u1', discord_username: null };
    await ensureProfile(session({ identities: [discord] }));
    expect(calls).toEqual([expect.objectContaining({ op: 'update', id: 'u1', payload: expect.objectContaining({ discord_username: 'mayak' }) })]);
  });

  it('leaves a complete profile alone', async () => {
    existing = { id: 'u1', discord_username: 'mayak' };
    await ensureProfile(session({ identities: [discord] }));
    expect(calls).toEqual([]);
  });
});

describe('liveProjectCount (3.83)', () => {
  const p = (id: string, archived_at: string | null) => ({ id, title: id, status: null, accent_color: null, archived_at });
  it('counts the live projects and leaves shelved ones out', () => {
    expect(liveProjectCount([p('a', null), p('b', '2026-12-01T00:00:00Z'), p('c', null)])).toBe(2);
    expect(liveProjectCount([])).toBe(0);
  });
});
