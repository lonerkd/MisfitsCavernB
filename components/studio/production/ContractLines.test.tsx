// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ list: vi.fn(), add: vi.fn(), update: vi.fn(), remove: vi.fn(), budget: vi.fn(), toast: vi.fn() }));
vi.mock('@/lib/supabase/contractLines', () => ({ listContractLines: h.list, addContractLine: h.add, updateContractLine: h.update, removeContractLine: h.remove }));
vi.mock('@/lib/studio', async (orig) => ({ ...(await orig<object>()), studio: { listBudgetLines: h.budget } }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: h.toast }) }));
import { ContractLines } from './ContractLines';

const line = (id: string, over: Record<string, unknown> = {}) => ({
  id, project_id: 'p1', document_id: 'd1', description: 'Day rate', amount: 1200, budget_item_id: null, account_number: null, position: 0,
  created_by: null, created_at: '', updated_at: `u-${id}`, ...over,
});

beforeEach(() => {
  h.budget.mockResolvedValue([{ id: 'b1', category: 'Crew', description: null }]);
  h.list.mockResolvedValue([line('l1'), line('l2', { document_id: 'other', description: 'Somebody else' })]);
});
afterEach(() => { cleanup(); Object.values(h).forEach((f) => f.mockReset()); });

describe('ContractLines', () => {
  it('lists only this contract’s lines, with the total', async () => {
    render(<ContractLines projectId="p1" documentId="d1" title="Lead actor" canWrite />);
    expect(await screen.findByLabelText('Description of Day rate')).toBeTruthy();
    expect(screen.queryByLabelText('Description of Somebody else')).toBeNull();
    expect(screen.getByText(/in all/)).toBeTruthy();
  });

  it('reads as words, with no fields, to someone who may only read the budget', async () => {
    render(<ContractLines projectId="p1" documentId="d1" title="Lead actor" canWrite={false} />);
    expect(await screen.findByText(/Day rate/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add line' })).toBeNull();
    expect(screen.queryByLabelText('Description of Day rate')).toBeNull();
  });

  it('adds a line to this contract after its last one, then clears the form', async () => {
    h.add.mockResolvedValue(line('l3'));
    render(<ContractLines projectId="p1" documentId="d1" title="Lead actor" canWrite />);
    fireEvent.change(await screen.findByLabelText('What the new line pays for'), { target: { value: 'Overtime' } });
    fireEvent.change(screen.getByLabelText('Amount of the new line'), { target: { value: '300' } });
    fireEvent.change(screen.getByLabelText('Account of the new line'), { target: { value: '1400' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add line' }));
    await waitFor(() => expect(h.add).toHaveBeenCalledWith('p1', 'd1', 1, { description: 'Overtime', amount: 300, budgetItemId: null, accountNumber: 1400 }));
    await waitFor(() => expect((screen.getByLabelText('What the new line pays for') as HTMLInputElement).value).toBe(''));
  });

  it('a refused save is told, and the form keeps what was typed', async () => {
    h.add.mockRejectedValue(new Error('You cannot change the budget of this project'));
    render(<ContractLines projectId="p1" documentId="d1" title="Lead actor" canWrite />);
    fireEvent.change(await screen.findByLabelText('What the new line pays for'), { target: { value: 'Overtime' } });
    fireEvent.change(screen.getByLabelText('Amount of the new line'), { target: { value: '300' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add line' }));
    await waitFor(() => expect(h.toast).toHaveBeenCalledWith('You cannot change the budget of this project', 'error'));
    expect((screen.getByLabelText('What the new line pays for') as HTMLInputElement).value).toBe('Overtime');
  });

  it('changing a line’s budget line saves it with its other fields kept; removing one is told', async () => {
    h.update.mockResolvedValue(line('l1'));
    h.remove.mockResolvedValue(undefined);
    render(<ContractLines projectId="p1" documentId="d1" title="Lead actor" canWrite />);
    fireEvent.change(await screen.findByLabelText('Budget line of Day rate'), { target: { value: 'b1' } });
    await waitFor(() => expect(h.update).toHaveBeenCalledWith('l1', { description: 'Day rate', amount: 1200, budgetItemId: 'b1', accountNumber: null }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Day rate' }));
    await waitFor(() => expect(h.remove).toHaveBeenCalledWith('l1'));
    await waitFor(() => expect(h.toast).toHaveBeenCalledWith('Line removed', 'success'));
  });

  it('a failed read says so and offers another try, never an empty contract', async () => {
    h.list.mockRejectedValue(new Error('down'));
    render(<ContractLines projectId="p1" documentId="d1" title="Lead actor" canWrite />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.queryByText(/No lines yet/)).toBeNull();
  });
});
