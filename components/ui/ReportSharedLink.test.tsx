// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const who = vi.fn();
const boardId = vi.fn();
const projectId = vi.fn();
const readsBoard = vi.fn();
const onFilm = vi.fn();
const scriptId = vi.fn();
const reviewId = vi.fn();
const person = vi.fn();
vi.mock('@/components/ui/ReportButton', () => ({ ReportButton: ({ kind, targetId }: { kind: string; targetId: string }) => <button type="button">{`report ${kind} ${targetId}`}</button> }));
vi.mock('@/lib/supabase/reports', () => ({
  signedInUserId: () => who(),
  sharedBoardId: (t: string) => boardId(t),
  canReadBoard: (id: string) => readsBoard(id),
  sharedScriptId: (t: string) => scriptId(t),
  reviewLinkId: (t: string) => reviewId(t),
  personId: (t: string) => person(t),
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

describe('ReportSharedLink for scripts, review links and people', () => {
  it.each([['script', scriptId], ['review', reviewId], ['profile', person]] as const)('flags the %s behind the token', async (kind, resolve) => {
    who.mockResolvedValue('u1'); resolve.mockResolvedValue('t1');
    render(<ReportSharedLink kind={kind} token="tok" />);
    expect(await screen.findByRole('button', { name: `report ${kind} t1` })).toBeTruthy();
    expect(resolve).toHaveBeenCalledWith('tok');
  });

  it('shows nothing on your own page', async () => {
    who.mockResolvedValue('u1'); person.mockResolvedValue('u1');
    render(<ReportSharedLink kind="profile" token="me" />);
    await waitFor(() => expect(person).toHaveBeenCalled());
    expect(screen.queryByRole('button')).toBeNull();
  });
});
