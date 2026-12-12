// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const who = vi.fn();
const boardId = vi.fn();
const projectId = vi.fn();
const readsBoard = vi.fn();
const onFilm = vi.fn();
vi.mock('@/components/ui/ReportButton', () => ({ ReportButton: ({ kind, targetId }: { kind: string; targetId: string }) => <button type="button">{`report ${kind} ${targetId}`}</button> }));
vi.mock('@/lib/supabase/reports', () => ({
  signedInUserId: () => who(),
  sharedBoardId: (t: string) => boardId(t),
  canReadBoard: (id: string) => readsBoard(id),
}));
vi.mock('@/lib/supabase/credit-requests', () => ({
  sharedProjectId: (t: string) => projectId(t),
  isOnTheFilm: (id: string) => onFilm(id),
}));
import ReportSharedLink from './ReportSharedLink';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('ReportSharedLink', () => {
  it('shows nothing to a visitor who is not signed in, and never asks for the id', async () => {
    who.mockResolvedValue(null);
    render(<ReportSharedLink kind="board" token="tok" />);
    await waitFor(() => expect(who).toHaveBeenCalled());
    expect(boardId).not.toHaveBeenCalled();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('reports the board behind the link for a signed-in outsider', async () => {
    who.mockResolvedValue('u1'); boardId.mockResolvedValue('b1'); readsBoard.mockResolvedValue(false);
    render(<ReportSharedLink kind="board" token="tok" />);
    expect(await screen.findByRole('button', { name: 'report board b1' })).toBeTruthy();
    expect(boardId).toHaveBeenCalledWith('tok');
  });

  it('stays away from the crew, who are already on the project', async () => {
    who.mockResolvedValue('u1'); projectId.mockResolvedValue('p1'); onFilm.mockResolvedValue(true);
    render(<ReportSharedLink kind="project" token="tok" />);
    await waitFor(() => expect(onFilm).toHaveBeenCalledWith('p1'));
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('reports the project for an outsider, and shows nothing when the link no longer resolves', async () => {
    who.mockResolvedValue('u1'); projectId.mockResolvedValueOnce('p1').mockResolvedValueOnce(null); onFilm.mockResolvedValue(false);
    render(<ReportSharedLink kind="project" token="tok" />);
    expect(await screen.findByRole('button', { name: 'report project p1' })).toBeTruthy();
    cleanup();
    render(<ReportSharedLink kind="project" token="closed" />);
    await waitFor(() => expect(projectId).toHaveBeenCalledWith('closed'));
    expect(screen.queryByRole('button')).toBeNull();
    expect(onFilm).toHaveBeenCalledTimes(1);
  });
});
