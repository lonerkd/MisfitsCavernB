// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { OfflineChanges } from './OfflineChanges';
import { enqueueWrite, flushWrites } from '@/lib/offline/write-queue';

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
});
