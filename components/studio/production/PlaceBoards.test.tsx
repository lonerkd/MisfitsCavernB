// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';

const list = vi.fn();
const create = vi.fn();
const open = vi.fn();
const toast = vi.fn();
vi.mock('@/lib/supabase/place-boards', () => ({ listPlaceBoards: (...a: unknown[]) => list(...a), createPlaceBoard: (...a: unknown[]) => create(...a) }));
vi.mock('@/lib/studio/canvas-nav', () => ({ openBoard: (id: string) => open(id) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1' }, userId: 'u1' }) }));

import { PlaceBoards } from './PlaceBoards';

beforeEach(() => { list.mockReset(); create.mockReset(); open.mockReset(); toast.mockReset(); });
afterEach(cleanup);

describe('PlaceBoards', () => {
  it('lists the place\'s boards and opens one', async () => {
    list.mockResolvedValue([{ id: 'b1', name: 'HARBOUR board', access: 'open', folded_at: null }, { id: 'b2', name: 'Night look', access: 'private', folded_at: null }]);
    render(<PlaceBoards place={{ id: 'l1', name: 'HARBOUR' }} />);
    fireEvent.click(await screen.findByRole('button', { name: /HARBOUR board/ }));
    expect(open).toHaveBeenCalledWith('b1');
    expect(screen.getByRole('button', { name: /Night look · private/ })).toBeTruthy();
  });

  it('starts a board for the place and opens it', async () => {
    list.mockResolvedValue([]);
    create.mockResolvedValue({ id: 'b9', name: 'HARBOUR board', access: 'open', folded_at: null });
    render(<PlaceBoards place={{ id: 'l1', name: 'HARBOUR' }} />);
    await screen.findByText(/No board yet/);
    fireEvent.click(screen.getByRole('button', { name: /Start a board/ }));
    await waitFor(() => expect(open).toHaveBeenCalledWith('b9'));
    expect(create).toHaveBeenCalledWith('p1', 'u1', { id: 'l1', name: 'HARBOUR' });
  });

  it('says so when the boards cannot be read, and when a board cannot be started', async () => {
    list.mockRejectedValue(new Error('no'));
    render(<PlaceBoards place={{ id: 'l1', name: 'HARBOUR' }} />);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Could not load/);
    create.mockRejectedValue(new Error('Could not make the board'));
    fireEvent.click(screen.getByRole('button', { name: /Start a board/ }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Could not make the board', 'error'));
  });
});
