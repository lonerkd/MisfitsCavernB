// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CrewStrip } from './CrewStrip';

const listDirectory = vi.fn();
vi.mock('@/lib/supabase/profiles', () => ({ listDirectory: (q: unknown) => listDirectory(q) }));
vi.mock('@/lib/os', () => ({ useCurrentUser: () => ({ user: { id: 'me' } }) }));
vi.mock('@/lib/hooks/useLoad', () => ({
  useLoad: () => ({ data: listDirectory(), error: null, loading: false, reload: () => {} }),
}));

afterEach(cleanup);

const person = (id: string) => ({ id, username: id, avatar_url: null, role: 'Editor' });

describe('CrewStrip', () => {
  it('leaves the person looking out of the list of people open to work', () => {
    listDirectory.mockReturnValue([person('me'), person('mara')]);
    render(<CrewStrip />);
    expect(screen.getByText('mara')).toBeTruthy();
    expect(screen.queryByText('me')).toBeNull();
  });

  it('says nobody else is open when the only one is the person looking', () => {
    listDirectory.mockReturnValue([person('me')]);
    render(<CrewStrip />);
    expect(screen.getByText('Nobody else has marked themselves open to work yet.')).toBeTruthy();
  });
});
