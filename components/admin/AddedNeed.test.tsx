// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ saveRuleEdit: vi.fn(async () => null), resetRuleEdit: vi.fn(async () => null) }));
vi.mock('@/lib/supabase/admin-path', () => api);
const toast = vi.fn();
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));

import { AddedNeedForm, AddedNeedRow } from './AddedNeed';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const need = { id: 'added-insurance', area: 'paperwork' as const, label: 'Insurance', detail: 'No documents are filed yet', place: { kind: 'hub' as const }, done: { op: 'gt' as const, fact: 'documents' as const, value: 0 }, capability: null };

describe('adding a need', () => {
  it('says what is missing instead of saving', () => {
    const onSave = vi.fn();
    render(<AddedNeedForm capabilities={[]} busy={false} onSave={onSave} onCancel={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add it' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('1 to 60'), 'error');
  });
  it('saves what was typed', () => {
    const onSave = vi.fn();
    render(<AddedNeedForm capabilities={['paperwork.write']} busy={false} onSave={onSave} onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText('Label'), { target: { value: 'Insurance' } });
    fireEvent.change(screen.getByLabelText('What is missing'), { target: { value: 'No documents are filed yet' } });
    fireEvent.change(screen.getByLabelText('Who can act on it'), { target: { value: 'paperwork.write' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add it' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ area: 'paperwork', label: 'Insurance', capability: 'paperwork.write', done: need.done }));
  });
  it('switches an added need off with its disc switch', async () => {
    const onChanged = vi.fn();
    const patch = { area: need.area, label: need.label, detail: need.detail, place: need.place, done: need.done };
    render(<ul><AddedNeedRow need={need} edit={{ key: 'need:added-insurance', patch, off: false, updated_at: '2026-12-22' }} capabilities={[]} onChanged={onChanged} /></ul>);
    fireEvent.click(screen.getByRole('switch', { name: /Insurance on/ }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(api.saveRuleEdit).toHaveBeenCalledWith('need:added-insurance', patch, true);
  });
});
