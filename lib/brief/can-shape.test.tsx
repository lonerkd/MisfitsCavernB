// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const db = vi.hoisted(() => ({ crew: null as unknown, project: null as unknown, reads: 0 }));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'me' }) }));
vi.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const q = { select: () => q, eq: () => q, maybeSingle: async () => { db.reads++; return { data: table === 'projects' ? db.project : db.crew }; } };
      return q;
    },
  },
}));
import { useCanShape } from './index';

beforeEach(() => { db.reads = 0; db.crew = { role: 'contributor', status: 'confirmed' }; });

async function ask(visibility: string | null) {
  db.project = visibility ? { visibility } : null;
  const { result } = renderHook(() => useCanShape('p', false));
  await waitFor(() => expect(db.reads).toBe(2));
  await new Promise((r) => setTimeout(r, 0));
  return result;
}

describe('who may shape a project', () => {
  it('lets a confirmed contributor of a project that is not private', async () => {
    const r = await ask('public');
    await waitFor(() => expect(r.current).toBe(true));
  });
  it('refuses crew of a private project, as the database does, and when the project cannot be read', async () => {
    expect((await ask('private')).current).toBe(false);
    db.reads = 0;
    expect((await ask(null)).current).toBe(false);
  });
  it('always lets the owner', () => {
    expect(renderHook(() => useCanShape('p', true)).result.current).toBe(true);
  });
});
