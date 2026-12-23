// @vitest-environment jsdom
// The budget templates screen: lists them, saves an edit and a new one, confirms a removal, and says when a save fails.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ list: vi.fn(), add: vi.fn(), save: vi.fn(), remove: vi.fn(), toast: vi.fn(), confirm: vi.fn() }));
vi.mock('@/lib/supabase/budget-templates', () => ({ listBudgetTemplates: api.list }));
vi.mock('@/lib/supabase/admin-budget-templates', () => ({ addTemplate: api.add, saveTemplate: api.save, removeTemplate: api.remove }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: api.toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => api.confirm }));

import Page from './page';

const micro = { id: 't1', name: 'Micro', description: 'Small', sort_order: 3, lines: [{ category: 'Cast', name: 'Stipends', amount: 600, above_the_line: true }] };

beforeEach(() => {
  vi.clearAllMocks();
  api.list.mockResolvedValue([micro]);
  api.add.mockResolvedValue(null);
  api.save.mockResolvedValue(null);
  api.remove.mockResolvedValue(null);
});
afterEach(cleanup);

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('admin budget templates', () => {
  it('lists each template with its line count and total, and saves an edit', async () => {
    render(<Page />);
    await screen.findByText('Micro');
    expect(screen.getByText(/1 lines · 600/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Micro' }));
    type('Line 1 amount', '750');
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));
    await waitFor(() => expect(api.save).toHaveBeenCalledWith('t1', { name: 'Micro', description: 'Small', lines: [{ category: 'Cast', name: 'Stipends', amount: 750, above_the_line: true }] }));
    expect(api.toast).toHaveBeenCalledWith('Saved Micro', 'success');
  });
  it('adds a new one after the last, and keeps the form when the save fails', async () => {
    api.add.mockResolvedValueOnce('denied');
    render(<Page />);
    await screen.findByText('Micro');
    fireEvent.click(screen.getByRole('button', { name: /New template/ }));
    type('Name', 'Doc');
    type('Line 1 name', 'Archive');
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));
    await waitFor(() => expect(api.toast).toHaveBeenCalledWith('Could not save it: denied', 'error'));
    expect(api.add).toHaveBeenCalledWith({ name: 'Doc', description: '', lines: [{ category: '', name: 'Archive', amount: 0, above_the_line: false }] }, 4);
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Doc');
  });
  it('removes only after the confirm', async () => {
    api.confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    render(<Page />);
    const button = await screen.findByRole('button', { name: 'Remove Micro' });
    fireEvent.click(button);
    await waitFor(() => expect(api.confirm).toHaveBeenCalled());
    expect(api.remove).not.toHaveBeenCalled();
    fireEvent.click(button);
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('t1'));
  });
});
