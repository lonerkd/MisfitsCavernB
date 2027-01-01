// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { fetchBrainInput, type BrainAssembly } from '@/lib/brain/assemble';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import type { ProjectNeedsInput } from '@/lib/brain/needs';
import type { ReadinessScene } from '@/lib/studio/readiness';
import { ProjectBrainLine } from './ProjectBrainLine';

vi.mock('@/lib/brain/assemble', () => ({ fetchBrainInput: vi.fn() }));
vi.mock('@/lib/roles/capabilities', () => ({ useMyCapabilities: vi.fn(), useCapabilityLabel: () => 'Decide casting' }));

const mem = vi.hoisted(() => ({
  rows: [] as Array<{ need_id: string; decision: string; reason: string | null; created_at: string; updated_at: string }>,
}));
vi.mock('@/lib/os/hooks', () => ({ useCurrentUser: () => ({ user: { id: 'me' }, isAuthenticated: true, isGuest: false, isAdmin: false }) }));
vi.mock('@/lib/supabase/brain-decisions', () => ({
  listMyBrainDecisions: async () => mem.rows,
  recordBrainDecision: async () => {},
  clearBrainDecision: async () => {},
}));

afterEach(() => { cleanup(); });
beforeEach(() => { vi.clearAllMocks(); mem.rows = []; });

const fetchMock = vi.mocked(fetchBrainInput);
const capsMock = vi.mocked(useMyCapabilities);

const scenes: ReadinessScene[] = [{ id: 'a', status: 'planned', shoot_day: 1 }];

const assembly = (cast: Set<string>): BrainAssembly => ({
  scenes,
  strip: { scenes: [], started: true },
  input: {
    cast,
    castOf: () => ['MAYA'],
    elementsByScene: new Map([['a', [{ name: 'Lantern', status: 'ready' as const }]]]),
    shotsByScene: new Map([['a', 2]]),
    refsByScene: new Map([['a', 1]]),
    dateOfDay: new Map([[1, '2026-10-03']]),
  } satisfies ProjectNeedsInput,
});

const caps = (held: string[]) => ({ caps: new Set(held), loading: false, error: false, can: (k: string) => held.includes(k) });

const settle = async () => { await act(async () => { await Promise.resolve(); }); await act(async () => { await Promise.resolve(); }); };

describe('ProjectBrainLine — the brain on Home, quiet by decision', () => {
  it('reads nothing until the page around it has finished its own reads', async () => {
    fetchMock.mockResolvedValue(assembly(new Set()));
    capsMock.mockReturnValue(caps(['casting.decide']));
    const { rerender } = render(<ProjectBrainLine projectId="p1" isOwner={false} ready={false} />);
    await settle();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(capsMock).not.toHaveBeenCalled();
    rerender(<ProjectBrainLine projectId="p1" isOwner={false} ready />);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('a project with nothing blocked shows no line', async () => {
    fetchMock.mockResolvedValue(assembly(new Set(['MAYA'])));
    capsMock.mockReturnValue(caps(['casting.decide']));
    const { container } = render(<ProjectBrainLine projectId="p1" isOwner={false} />);
    await settle();
    expect(container.textContent).toBe('');
  });

  it('a blocked project shows one line: the top need, linked to its fix', async () => {
    fetchMock.mockResolvedValue(assembly(new Set()));
    capsMock.mockReturnValue(caps(['casting.decide']));
    render(<ProjectBrainLine projectId="p1" isOwner={false} />);
    const link = await screen.findByRole('link', { name: /Cast MAYA/ });
    expect(link.getAttribute('href')).toBe('/studio?tab=production&view=cast&project=p1#casting-board');
    expect(screen.getByText(/1 scene blocked/)).toBeTruthy();
  });

  it('a location-blocked project shows the line, linked to Locations — it does not throw', async () => {
    // The 2026-12-03 Home crash: the location need carried no place, and
    // rendering its link read place.kind of undefined.
    fetchMock.mockResolvedValue({
      scenes: [{ id: 'a', status: 'planned', shoot_day: 1, location: 'Harbor' }],
      strip: { scenes: [], started: true },
      input: {
        cast: new Set(['MAYA']),
        castOf: () => ['MAYA'],
        elementsByScene: new Map([['a', [{ name: 'Lantern', status: 'ready' as const }]]]),
        shotsByScene: new Map([['a', 2]]),
        refsByScene: new Map([['a', 1]]),
        dateOfDay: new Map([[1, '2026-10-03']]),
        locations: new Map(),
      } satisfies ProjectNeedsInput,
    });
    capsMock.mockReturnValue(caps([]));
    render(<ProjectBrainLine projectId="p1" isOwner={false} />);
    const link = await screen.findByRole('link', { name: /HARBOR/ });
    expect(link.getAttribute('href')).toBe('/studio?tab=production&view=locations&project=p1');
    expect(screen.getByText(/1 scene blocked/)).toBeTruthy();
  });

  it('a need this viewer cannot act on stays quiet — it is someone else’s line', async () => {
    fetchMock.mockResolvedValue(assembly(new Set()));
    capsMock.mockReturnValue(caps([]));
    const { container } = render(<ProjectBrainLine projectId="p1" isOwner={false} />);
    await settle();
    expect(container.textContent).toBe('');
  });

  it('a need I dismissed — my persisted memory — never becomes the line', async () => {
    fetchMock.mockResolvedValue(assembly(new Set()));
    capsMock.mockReturnValue(caps(['casting.decide']));
    mem.rows = [{ need_id: 'scenes:cast', decision: 'dismissed', reason: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' }];
    const { container } = render(<ProjectBrainLine projectId="p1" isOwner={false} />);
    await settle();
    expect(container.textContent).toBe('');
  });

  it('a read that could not be gathered is silence, not a false alarm', async () => {
    fetchMock.mockResolvedValue(null);
    capsMock.mockReturnValue(caps(['casting.decide']));
    const { container } = render(<ProjectBrainLine projectId="p1" isOwner={true} />);
    await settle();
    expect(container.textContent).toBe('');
  });

  it('"Why this?" opens what the brain read, what it found, the ranking and the viewer\'s door', async () => {
    fetchMock.mockResolvedValue(assembly(new Set()));
    capsMock.mockReturnValue(caps(['casting.decide']));
    render(<ProjectBrainLine projectId="p1" isOwner={false} />);
    await settle();
    expect(screen.queryByTestId('brain-why')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Why this?' }));
    const why = screen.getByTestId('brain-why').textContent ?? '';
    expect(why).toContain('Read the scenes and the cast list.');
    expect(why).toContain('holds up 1 scene');
    expect(why).toContain('decide casting');
  });
});
