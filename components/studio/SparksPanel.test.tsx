// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ listSparks: vi.fn(), setIntakeState: vi.fn(), promoteIntake: vi.fn(), toast: vi.fn() }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('./StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1' } }) }));
vi.mock('@/lib/intake/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/intake/client')>();
  return { ...actual, listSparks: mocks.listSparks, setIntakeState: mocks.setIntakeState, promoteIntake: mocks.promoteIntake };
});

import { SparksPanel } from './SparksPanel';

const item = (over: Record<string, unknown> = {}) => ({
  id: 'i1', key: 'ik1:note:abc', kind: 'note', raw: 'Foghorn idea', source: 'paste', state: 'kept',
  meta: {}, promoted_item: null, flags: [], created_at: '2026-12-31T00:00:00Z', updated_at: '2026-12-31T00:00:00Z',
  effective_state: 'kept', was_promoted: false, ...over,
});
const link = () => item({ id: 'i2', key: 'ik1:url:xyz', kind: 'url', raw: 'https://example.com/lighthouse', source: 'share' });

let kept: unknown[] = [];
let dismissed: unknown[] = [];

beforeEach(() => {
  vi.clearAllMocks();
  kept = [item(), link()];
  dismissed = [];
  mocks.listSparks.mockImplementation(async (_pid: string, state: string) => ({
    items: state === 'dismissed' ? dismissed : kept, next: null,
  }));
  mocks.setIntakeState.mockResolvedValue(item({ state: 'dismissed' }));
  mocks.promoteIntake.mockResolvedValue({
    entity: { id: 'e1', kind: 'spark', label: 'Foghorn idea', tier: 'spark', table: 'project_items' },
    created: true, marked: true, truncated: false,
  });
});
afterEach(() => { cleanup(); });

describe('SparksPanel', () => {
  it('lists kept sparks; only a link can become a reference', async () => {
    render(<SparksPanel />);
    expect(await screen.findByText('Foghorn idea')).toBeTruthy();
    expect(screen.getByText('https://example.com/lighthouse')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Reference/ })).toHaveLength(1);
    expect(mocks.listSparks).toHaveBeenCalledWith('p1', 'kept');
  });

  it('promoting a spark calls the route, toasts, and the item leaves the kept list', async () => {
    render(<SparksPanel />);
    const row = (await screen.findByText('Foghorn idea')).closest('li')!;
    kept = [link()];
    await act(async () => { fireEvent.click(Array.from(row.querySelectorAll('button')).find((b) => b.textContent?.includes('Make spark'))!); });
    expect(mocks.promoteIntake).toHaveBeenCalledWith('p1', 'i1', { as: 'spark' });
    expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining('Added to the project as'), 'success');
    await waitFor(() => expect(screen.queryByText('Foghorn idea')).toBeNull());
  });

  it('dismisses from Kept and restores from Dismissed', async () => {
    render(<SparksPanel />);
    await screen.findByText('Foghorn idea');
    dismissed = [item()];
    kept = [link()];
    const fogRow = screen.getByText('Foghorn idea').closest('li')!;
    await act(async () => { fireEvent.click(within(fogRow).getByRole('button', { name: 'Dismiss' })); });
    expect(mocks.setIntakeState).toHaveBeenCalledWith('p1', 'i1', 'dismissed');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Dismissed' })); });
    expect(await screen.findByText('Foghorn idea')).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Restore' })); });
    expect(mocks.setIntakeState).toHaveBeenCalledWith('p1', 'i1', 'kept');
  });

  it('a promoted item whose thing is gone reads kept, says so, and offers no dismiss', async () => {
    kept = [item({ was_promoted: true, effective_state: 'kept', state: 'promoted', promoted_item: 'gone-id' })];
    render(<SparksPanel />);
    expect(await screen.findByText(/back here/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Dismiss' })).toBeNull();
    expect(screen.getByRole('button', { name: /Make spark/ })).toBeTruthy();
  });

  it('a load failure says so and Try again reloads', async () => {
    mocks.listSparks.mockRejectedValueOnce(new Error('down'));
    render(<SparksPanel />);
    expect(await screen.findByText(/Could not load your sparks/)).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    expect(await screen.findByText('Foghorn idea')).toBeTruthy();
  });
});
