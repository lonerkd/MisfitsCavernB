// @vitest-environment jsdom
// The who-writes-what screen: shows each record type's departments, adds one, and removes one only after a confirm.
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({ list: vi.fn(), add: vi.fn(), remove: vi.fn(), toast: vi.fn(), confirm: vi.fn() }));
vi.mock('@/lib/supabase/admin-record-departments', () => ({ listRecordDepartments: api.list, addRecordDepartment: api.add, removeRecordDepartment: api.remove }));
vi.mock('@/lib/crafts/crafts', () => ({ loadCrafts: async () => [], byDepartment: () => [{ department: 'Camera' }, { department: 'Sound' }] }));
vi.mock('@/components/admin/CatalogueFeed', () => ({ CatalogueFeed: () => null }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: api.toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => api.confirm }));

import Page from './page';

beforeEach(() => {
  vi.clearAllMocks();
  api.list.mockResolvedValue([{ kind: 'soundReports', department: 'Sound' }]);
  api.add.mockResolvedValue(null);
  api.remove.mockResolvedValue(null);
});
afterEach(cleanup);

const row = async () => within(await screen.findByRole('listitem', { name: 'Sound reports' }));

describe('admin departments', () => {
  it('offers only the departments a type does not have yet, and adds the picked one', async () => {
    render(<Page />);
    const select = (await row()).getByRole('combobox');
    expect([...select.querySelectorAll('option')].map((o) => o.value)).toEqual(['', 'Camera']);
    fireEvent.change(select, { target: { value: 'Camera' } });
    await waitFor(() => expect(api.add).toHaveBeenCalledWith({ kind: 'soundReports', department: 'Camera' }));
    expect(api.toast).toHaveBeenCalledWith('Camera added to sound reports', 'success');
  });
  it('removes after the confirm and says when it fails', async () => {
    api.confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    api.remove.mockResolvedValueOnce('denied');
    render(<Page />);
    const button = (await row()).getByRole('button', { name: 'Remove Sound from Sound reports' });
    fireEvent.click(button);
    await waitFor(() => expect(api.confirm).toHaveBeenCalled());
    expect(api.remove).not.toHaveBeenCalled();
    fireEvent.click(button);
    await waitFor(() => expect(api.toast).toHaveBeenCalledWith('Could not change it: denied', 'error'));
  });
});
