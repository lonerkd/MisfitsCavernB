// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { OfflineChanges } from './OfflineChanges';
import { STALE_MESSAGE, enqueueWrite, flushWrites, loadRefused, loadWrites } from '@/lib/offline/write-queue';
import { ConfirmProvider } from '@/components/ui/Confirm';
import { ToastProvider } from '@/components/ui/Toast';

const entry = (id: string) => ({ id, userId: 'u1', at: '2026-12-06T10:00:00Z', method: 'PATCH' as const, url: 'https://p.supabase.co/rest/v1/shoot_days', headers: {}, body: '{}', table: 'shoot_days' });

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe('OfflineChanges', () => {
  it('says how many changes wait on this device', () => {
    enqueueWrite(entry('a'));
    enqueueWrite(entry('b'));
    render(<OfflineChanges userId="u1" />);
    expect(screen.getByText(/2 changes saved on this device/)).toBeTruthy();
  });

  it('lists a refused change with its reason and lets the person dismiss it', async () => {
    enqueueWrite(entry('a'));
    await flushWrites('u1', async () => ({ kind: 'refused', message: 'Locked for the shoot' }));
    render(<OfflineChanges userId="u1" />);
    expect(screen.getByText(/Edit in shoot days/)).toBeTruthy();
    expect(screen.getByText('Locked for the shoot')).toBeTruthy();
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Dismiss' })); });
    expect(screen.queryByText('Locked for the shoot')).toBeNull();
  });

  it('says a change that reached only some rows was partly saved, with why', async () => {
    enqueueWrite(entry('a'));
    await flushWrites('u1', async () => ({ kind: 'sent', skipped: 'Part of this change was not made.' }));
    render(<OfflineChanges userId="u1" />);
    expect(screen.getByText(/was only partly saved/)).toBeTruthy();
    expect(screen.queryByText(/couldn’t be saved/)).toBeNull();
    expect(screen.getByText('Part of this change was not made.')).toBeTruthy();
  });

  it('offers "Apply mine" only on a change refused because a newer one was kept, and asks first', async () => {
    enqueueWrite(entry('a'));
    enqueueWrite({ ...entry('b'), at: '2026-12-06T11:00:00Z' });
    let i = 0;
    await flushWrites('u1', async () => (i++ === 0 ? { kind: 'refused', message: STALE_MESSAGE } : { kind: 'refused', message: 'Locked for the shoot' }));
    render(<ToastProvider><ConfirmProvider><OfflineChanges userId="u1" /></ConfirmProvider></ToastProvider>);
    expect(screen.getAllByRole('button', { name: 'Apply mine' })).toHaveLength(1);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Apply mine' })); });
    expect(screen.getByText('Apply your offline change?')).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Apply mine' }).at(-1)!); });
    expect(loadWrites('u1')).toHaveLength(1);
    expect(loadRefused('u1').map((r) => r.message)).toEqual(['Locked for the shoot']);
  });
});
