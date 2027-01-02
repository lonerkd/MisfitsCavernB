// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';

const h = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('@/lib/supabase/contractLines', () => ({ listContractLines: h.list }));
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1', title: 'Film', settings: null, accent_color: null, logo_url: null }, isOwner: false }) }));
vi.mock('@/lib/os', () => ({ useProject: () => ({ refreshProject: vi.fn() }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/supabase/progress', () => ({ patchProjectSettings: vi.fn() }));
import { AccountsSection } from './AccountsSection';

const lines = [{ id: 'b1', category: 'Cast', description: null, amount: 1000 }];
const summary = { lines: [{ id: 'b1', label: 'Cast', planned: 1000, committed: 0, paid: 0, left: 1000 }] } as never;
const cl = (id: string, over: Record<string, unknown> = {}) => ({ id, amount: 500, budget_item_id: null, account_number: null, ...over });

beforeEach(() => h.list.mockResolvedValue([]));
afterEach(() => { cleanup(); h.list.mockReset(); });

describe('AccountsSection, under contract', () => {
  it('files a contract line under its own account, else its budget line’s, and names what has no account', async () => {
    h.list.mockResolvedValue([cl('c1', { account_number: 2300 }), cl('c2', { budget_item_id: 'b1', amount: 250 }), cl('c3', { amount: 75 })]);
    render(<AccountsSection lines={lines as never} summary={summary} />);
    const table = await screen.findByTestId('accounts-contracts');
    expect(within(table).getByText('2300 · Equipment').closest('tr')?.textContent).toContain('500');
    expect(within(table).getByText('1400 · Cast').closest('tr')?.textContent).toContain('250');
    expect(within(table).getByText(/No account/).closest('tr')?.textContent).toContain('75');
  });

  it('draws nothing when no contract has a line', async () => {
    render(<AccountsSection lines={lines as never} summary={summary} />);
    await screen.findByTestId('accounts-section');
    expect(screen.queryByTestId('accounts-contracts')).toBeNull();
  });

  it('a failed read of the contracts is told, not left as nothing', async () => {
    h.list.mockRejectedValue(new Error('down'));
    render(<AccountsSection lines={lines as never} summary={summary} />);
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});
