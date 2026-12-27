// @vitest-environment jsdom
// Money zones (Caps deeper tool-internal slice): hovering a spend row or a
// timesheet row publishes controls that call the same handlers as the row's
// own buttons — markPaid, remove (through its confirm), decide. The
// timesheet remove has no confirm, so it never rides a bare digit.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const expense = { id: 'x1', description: 'Lens package', amount: 450, status: 'committed', spent_on: '2026-12-01', vendor_id: null, budget_item_id: null, po_number: null };
const sheet = { id: 't1', user_id: 'u2', work_date: '2026-12-02', hours: 8, note: null, status: 'submitted', rate: null };
const updateExpense = vi.hoisted(() => vi.fn(async (id: string, patch: object) => ({ id, ...patch })));
const deleteExpense = vi.hoisted(() => vi.fn(async () => {}));
const decideTimesheet = vi.hoisted(() => vi.fn(async (id: string, status: string) => ({ id, status })));
const confirm = vi.hoisted(() => vi.fn(async () => true));

vi.mock('../StudioContext', () => ({
  useStudio: () => ({
    project: { id: 'p1', title: 'Film', currency: 'CAD', accent_color: null, logo_url: null, budget_approved_at: null, budget_approved_total: null, budget_approved_lines: null, budget_approved_by: null },
    scenes: { rows: [] },
    userId: 'u1',
    isOwner: true,
  }),
}));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => confirm }));
vi.mock('@/lib/roles/capabilities', () => ({
  useMyCapabilities: () => ({ can: () => true, loading: false }),
}));
vi.mock('@/components/roles/NeedsCapability', () => ({ NeedsCapability: () => null }));
vi.mock('@/lib/breakdown', () => ({
  useBreakdown: () => ({ status: 'loading', categories: { rows: [] }, elements: { rows: [] }, tags: { rows: [] } }),
}));
vi.mock('@/lib/studio', () => ({
  money: (n: number) => `$${n}`,
  moneySummary: () => ({ lines: [], totals: { planned: 0, committed: 0, paid: 0, left: 0 }, labour: { paid: 0 }, unassigned: 0, fxMissing: 0 }),
  studio: {
    listBudgetLines: async () => [],
    listVendors: async () => [],
    updateExpense,
    deleteExpense,
    decideTimesheet,
    deleteTimesheet: vi.fn(async () => {}),
    logHours: vi.fn(async () => ({})),
    addExpense: vi.fn(async () => ({})),
    addVendor: vi.fn(async () => ({})),
  },
  useExpenses: () => ({ rows: [expense], upsertLocal: vi.fn(), removeLocal: vi.fn() }),
  useTimesheets: () => ({ rows: [sheet], upsertLocal: vi.fn(), removeLocal: vi.fn() }),
}));
vi.mock('@/lib/os/undo-rows', () => ({
  undoableDelete: async ({ remove }: { remove: () => Promise<void> }) => { await remove(); },
}));
vi.mock('@/lib/os/undo', () => ({ pushUndo: vi.fn(), undoOrigin: () => ({}) }));
vi.mock('../ToolHeader', () => ({ ToolHeader: ({ title }: { title: string }) => <h3>{title}</h3> }));
vi.mock('@/components/ui/PrintButton', () => ({ PrintButton: () => null }));
vi.mock('@/components/ui/Skeleton', () => ({ Skeleton: () => null }));
vi.mock('./BudgetLines', () => ({ BudgetLines: () => null }));
vi.mock('./BudgetApproval', () => ({ BudgetApproval: () => null }));
vi.mock('./CashFlowSection', () => ({ CashFlowSection: () => null }));
vi.mock('./LabourSection', () => ({ LabourSection: () => null }));
vi.mock('./GearCostsSection', () => ({ GearCostsSection: () => null }));
vi.mock('./LocationCostsSection', () => ({ LocationCostsSection: () => null }));
vi.mock('./TaxSection', () => ({ TaxSection: () => null }));
// Its counts are a live read: unmocked, it opened a real Realtime socket, which failed the run on CI.
vi.mock('./LinkedRecords', () => ({ LinkedRecords: () => null, useLinkedRecordCounts: () => ({ byId: new Map(), failed: false }) }));

import { PillProvider, usePill } from '@/lib/os/PillContext';
import { MoneyView } from './MoneyView';

/** The deck, reduced to buttons: what the digits would press right now. */
function Probe() {
  const { activeDescriptor, contextSource } = usePill();
  return (
    <div>
      <output data-testid="probe">{contextSource}:{activeDescriptor?.title ?? 'none'}</output>
      {(activeDescriptor?.actions ?? []).map((a) => (
        <button key={a.id} type="button" data-testid={`zone-${a.id}`} onClick={a.onClick}>{a.slot}:{a.label}</button>
      ))}
    </div>
  );
}

const renderMoney = () => render(
  <PillProvider><Probe /><MoneyView crew={[{ user_id: 'u2', username: 'Ada' }]} /></PillProvider>,
);

afterEach(() => { cleanup(); vi.clearAllMocks(); confirm.mockResolvedValue(true); });

describe('MoneyView zones', () => {
  it('hovering a spend row offers mark-paid (create) and remove (more), firing the row handlers', async () => {
    renderMoney();
    const row = (await screen.findByText('Lens package')).closest('li')!;
    fireEvent.mouseEnter(row);
    expect(screen.getByTestId('probe').textContent).toBe('hover:Lens package');
    expect(screen.getByTestId('zone-mark-paid-x1').textContent).toBe('create:Mark paid');
    fireEvent.click(screen.getByTestId('zone-mark-paid-x1'));
    await waitFor(() => expect(updateExpense).toHaveBeenCalledWith('x1', { status: 'paid' }));

    fireEvent.click(screen.getByTestId('zone-remove-spend-x1'));
    await waitFor(() => expect(deleteExpense).toHaveBeenCalledWith('x1'));
    expect(confirm).toHaveBeenCalled(); // destructive rides its existing confirm, never a bare digit
  });

  it('hovering a submitted timesheet offers approve/reject, and no remove', async () => {
    renderMoney();
    const row = (await screen.findByText(/Ada · 2026-12-02/)).closest('li')!;
    fireEvent.mouseEnter(row);
    expect(screen.getByTestId('probe').textContent).toBe('hover:Ada · 2026-12-02');
    fireEvent.click(screen.getByTestId('zone-approve-hours-t1'));
    await waitFor(() => expect(decideTimesheet).toHaveBeenCalledWith('t1', 'approved', undefined));
    expect(screen.queryByTestId('zone-remove-hours-t1')).toBeNull();
  });
});
