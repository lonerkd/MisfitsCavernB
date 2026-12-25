// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const read = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/client', () => {
  const q: Record<string, unknown> = {};
  q.select = () => q; q.eq = () => q; q.order = () => read();
  return { supabase: { from: () => q } };
});

import { BranchedBoards } from './BranchedBoards';

afterEach(cleanup);
beforeEach(() => read.mockReset());

describe('BranchedBoards', () => {
  it('lists the boards, a folded one marked, and opens the one pressed', async () => {
    read.mockResolvedValue({ data: [{ id: 'b1', name: 'Night drive', folded_at: null }, { id: 'b2', name: 'Harbour', folded_at: '2026-12-01' }], error: null });
    const onOpen = vi.fn();
    render(<BranchedBoards projectId="p" entityId="e" onOpen={onOpen} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Harbour (folded)' }));
    expect(onOpen).toHaveBeenCalledWith('b2');
    expect(screen.getByRole('button', { name: 'Night drive' })).toBeTruthy();
  });

  it('shows nothing when nothing was branched from the thing', async () => {
    read.mockResolvedValue({ data: [], error: null });
    const { container } = render(<BranchedBoards projectId="p" entityId="e" onOpen={() => {}} />);
    await waitFor(() => expect(read).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });

  it('says when the read failed and reads again on Try again', async () => {
    read.mockResolvedValueOnce({ data: null, error: { message: 'no' } }).mockResolvedValue({ data: [{ id: 'b1', name: 'Night drive', folded_at: null }], error: null });
    render(<BranchedBoards projectId="p" entityId="e" onOpen={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Night drive' })).toBeTruthy();
  });
});
