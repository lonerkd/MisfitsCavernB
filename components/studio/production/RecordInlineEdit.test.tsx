// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { RecordInlineEdit } from './RecordInlineEdit';

type Rec = { id: string; take: string; mic: string; notes: string };
const rec: Rec = { id: 'r1', take: '1A', mic: 'Boom', notes: '' };
const fields = [{ key: 'take' as const, label: 'Take' }, { key: 'mic' as const, label: 'Mic' }, { key: 'notes' as const, label: 'Notes', long: true }];
afterEach(cleanup);

describe('RecordInlineEdit', () => {
  it('saves the changed record and closes', async () => {
    const onSave = vi.fn(async () => true), onCancel = vi.fn();
    render(<RecordInlineEdit record={rec} fields={fields} required="take" onSave={onSave} onCancel={onCancel} />);
    fireEvent.change(screen.getByLabelText('Mic'), { target: { value: 'Boom + lav' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ ...rec, mic: 'Boom + lav' }));
    await waitFor(() => expect(onCancel).toHaveBeenCalled());
  });
  it('stays open when the save fails, and will not save a blank name', async () => {
    const onSave = vi.fn(async () => false), onCancel = vi.fn();
    render(<RecordInlineEdit record={rec} fields={fields} required="take" onSave={onSave} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Take'), { target: { value: '  ' } });
    expect((screen.getByRole('button', { name: /Save/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});
