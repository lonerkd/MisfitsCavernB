// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const pieces = vi.fn(), owner = vi.fn(), releases = vi.fn();
let search = '';
vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(search) }));
vi.mock('@/lib/supabase/portfolio', () => ({ getPortfolioProjects: () => pieces(), getPortfolioOwner: () => owner() }));
vi.mock('@/lib/supabase/campaigns', () => ({ listReleases: () => releases() }));
vi.mock('@/lib/os', () => ({ awaitOSUser: async () => ({ id: 'u1' }), ProtectedPage: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
const stage = vi.fn();
vi.mock('@/lib/os/PillContext', () => ({ usePillStage: (s: unknown) => stage(s) }));
vi.mock('@/lib/os/usePhone', () => ({ usePhoneLayout: () => ({ phone: false }) }));
vi.mock('@/components/portfolio/PortfolioLinks', () => ({ PortfolioLinks: () => null }));
vi.mock('@/components/island/PillZone', () => ({ PillZone: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/ui/AmbientLight', () => ({ default: () => null }));
vi.mock('@/components/ui/GrainOverlay', () => ({ default: () => null }));
import PortfolioPage from './page';

beforeEach(() => {
  search = '';
  pieces.mockResolvedValue([]);
  owner.mockResolvedValue({ username: 'maya', role: null, location: null, bio: null, avatar_url: null, status: null });
  releases.mockResolvedValue({ projects: [], campaigns: [] });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe('/portfolio', () => {
  it('a failed festivals read is said on the Distribution tab, never “nothing tracked”', async () => {
    search = 'tab=distribution';
    releases.mockRejectedValue(new Error('releases down'));
    render(<PortfolioPage />);
    expect(await screen.findByText(/could not load your festivals and campaigns/i)).toBeTruthy();
    expect(screen.queryByText(/No festival submissions tracked/)).toBeNull();
    expect(screen.queryByText(/No campaigns planned/)).toBeNull();
  });

  it('while the festivals are still being read, it never says “nothing tracked”', async () => {
    search = 'tab=distribution';
    releases.mockReturnValue(new Promise(() => {}));
    render(<PortfolioPage />);
    expect(await screen.findByText('Festival Circuit')).toBeTruthy();
    expect(screen.queryByText(/No festival submissions tracked/)).toBeNull();
    expect(screen.queryByText(/No campaigns planned/)).toBeNull();
  });

  it('a failed pieces read keeps the name and bio that did load', async () => {
    pieces.mockRejectedValue(new Error('down'));
    render(<PortfolioPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'maya' })).toBeTruthy();
    expect(await screen.findByText(/could not load your portfolio/i)).toBeTruthy();
    expect(screen.queryByText(/0 Projects/)).toBeNull();
    expect(stage.mock.lastCall?.[0].fields).toEqual([]);
  });

  it('a failed profile read is said, and does not ask the person to write what may be there', async () => {
    owner.mockRejectedValue(new Error('down'));
    render(<PortfolioPage />);
    expect(await screen.findByText(/could not load your name and bio/i)).toBeTruthy();
    expect(screen.queryByText(/Say what you do/)).toBeNull();
  });
});
