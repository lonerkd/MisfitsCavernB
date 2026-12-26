// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@/lib/supabase/phase-gates', async (orig) => ({ ...(await orig<typeof import('@/lib/supabase/phase-gates')>()), listPhaseGates: h.list }));
import { PhaseGateHistory } from './PhaseGateHistory';
import { gateSummary } from '@/lib/supabase/phase-gates';

afterEach(() => { cleanup(); h.list.mockReset(); });

describe('PhaseGateHistory', () => {
  it('summarises a gate in words', () => {
    expect(gateSummary({ from_status: 'pre-production', to_status: 'production', carried: 12, archived: 3 })).toBe('Pre production → Production: 12 carried, 3 archived');
    expect(gateSummary({ from_status: 'development', to_status: 'production', carried: 0, archived: 0 })).toBe('Development → Production: 0 carried');
  });
  it('lists the gates passed', async () => {
    h.list.mockResolvedValue([{ id: 'g1', from_status: 'development', to_status: 'production', carried: 4, archived: 1, decided_at: '2026-12-01T10:00:00Z' }]);
    render(<PhaseGateHistory projectId="p1" />);
    expect(await screen.findByText(/Development → Production: 4 carried, 1 archived/)).toBeTruthy();
  });
  it('draws nothing before a first gate, and says when it cannot read', async () => {
    h.list.mockResolvedValue([]);
    const { container } = render(<PhaseGateHistory projectId="p1" />);
    await Promise.resolve();
    expect(container.textContent).toBe('');
    cleanup();
    h.list.mockRejectedValue(new Error('x'));
    render(<PhaseGateHistory projectId="p1" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});
