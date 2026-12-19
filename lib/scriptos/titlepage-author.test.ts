import { describe, it, expect, vi, beforeEach } from 'vitest';

const getSession = vi.fn();
const maybeSingle = vi.fn();
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    auth: { getSession: () => getSession() },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => maybeSingle() }) }) }),
  },
}));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => null }));

import { accountAuthorName, getDefaultTitlePage, withAuthor } from './titlepage';

const session = (user: object | null) => ({ data: { session: user ? { user } : null } });

describe('withAuthor: an empty title page is written by the person', () => {
  it('fills an empty author with the name', () => {
    expect(withAuthor(getDefaultTitlePage(), 'Alex Writer').author).toBe('Alex Writer');
  });
  it('keeps an author someone typed', () => {
    expect(withAuthor({ ...getDefaultTitlePage(), author: 'Sam Lee' }, 'Alex Writer').author).toBe('Sam Lee');
  });
  it('leaves an author the person cleared on purpose empty', () => {
    expect(withAuthor({ ...getDefaultTitlePage(), noAuthor: true }, 'Alex Writer').author).toBe('');
  });
  it('does nothing without a name', () => {
    expect(withAuthor(getDefaultTitlePage(), '  ').author).toBe('');
  });
});

describe('accountAuthorName', () => {
  beforeEach(() => { getSession.mockReset(); maybeSingle.mockReset(); });

  it("takes the sign-in's full name first", async () => {
    getSession.mockResolvedValue(session({ id: 'u1', user_metadata: { full_name: 'Alex Writer', name: 'Alex' }, identities: [] }));
    expect(await accountAuthorName()).toBe('Alex Writer');
  });
  it("takes Discord's display name when the sign-in has no name", async () => {
    getSession.mockResolvedValue(session({ id: 'u1', user_metadata: {}, identities: [{ provider: 'discord', identity_data: { global_name: 'Alex W' } }] }));
    expect(await accountAuthorName()).toBe('Alex W');
  });
  it('falls back to the username', async () => {
    getSession.mockResolvedValue(session({ id: 'u1', user_metadata: {}, identities: [] }));
    maybeSingle.mockResolvedValue({ data: { username: 'alexw' } });
    expect(await accountAuthorName()).toBe('alexw');
  });
  it('is empty when signed out or when the lookup fails', async () => {
    getSession.mockResolvedValue(session(null));
    expect(await accountAuthorName()).toBe('');
    getSession.mockRejectedValue(new Error('offline'));
    expect(await accountAuthorName()).toBe('');
  });
});
