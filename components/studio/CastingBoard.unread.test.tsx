// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const t = vi.hoisted(() => ({ toast: vi.fn(), castings: vi.fn(), print: vi.fn(() => true), allNotes: vi.fn(), allCands: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: t.toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));
vi.mock('@/lib/print/print', () => ({ printDocument: t.print }));
vi.mock('@/lib/supabase/casting', () => ({
  getCastingsForProject: t.castings, listCastingHistory: async () => [], listCastingNotes: async () => [], listAllCastingNotes: t.allNotes,
  listAllCandidates: t.allCands, listAuditions: async () => [], historyName: () => ({ name: '', was: null }),
  setCasting: vi.fn(), removeCasting: vi.fn(), addCastingNote: vi.fn(), deleteCastingNote: vi.fn(), scheduleAudition: vi.fn(), cancelAudition: vi.fn(),
}));
vi.mock('@/lib/supabase/activity', () => ({ logActivity: vi.fn() }));
vi.mock('@/lib/studio', () => {
  const none = { rows: [] };
  return { useCharacterMedia: () => none, useCharacters: () => none, useSceneCharacters: () => none, useSignedUrls: () => ({}), mediaSrc: () => null };
});
vi.mock('./StudioContext', () => {
  const studio = { project: { id: 'p', title: 'Film' }, userId: 'u', isOwner: true, scriptId: 's', scriptFormat: 'screenplay', scenes: { rows: [] }, mediaById: new Map() };
  return { useStudio: () => studio };
});
vi.mock('@/lib/roles/capabilities', () => ({ useMyCapabilities: () => ({ loading: false, can: () => true }) }));
vi.mock('./production/useScriptCharacters', () => {
  const v = { chars: [{ name: 'MAYA', color: 'var(--accent)', row: { id: 'm' } }], status: 'ready' };
  return { useScriptCharacters: () => v };
});
vi.mock('./toolFind', () => ({ useRecordFind: (rows: unknown[]) => ({ shown: rows }) }));
vi.mock('./CandidateShortlist', () => ({ CandidateShortlist: ({ onCast }: { onCast?: unknown }) => <div>{onCast ? 'can cast from shortlist' : 'no casting from shortlist'}</div> }));
vi.mock('./AuditionDays', () => ({ AuditionDays: () => null }));
vi.mock('./media/MediaThumb', () => ({ MediaThumbVisual: () => null }));
import { CastingBoard } from './CastingBoard';

beforeEach(() => { t.allNotes.mockResolvedValue([]); t.allCands.mockResolvedValue([]); });
afterEach(() => { cleanup(); vi.resetAllMocks(); t.print.mockReturnValue(true); });

const printSheet = () => {
  fireEvent.click(screen.getByRole('button', { name: /Print suite/ }));
  fireEvent.click(screen.getByRole('button', { name: /Print \/ PDF/ }));
};

describe('the casting board before the crew is read', () => {
  it('does not say no crew is recruited', async () => {
    t.castings.mockResolvedValue({});
    render(<CastingBoard crew={[]} crewUnknown />);
    fireEvent.click(screen.getByRole('button', { name: /MAYA/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Assign crew' }));
    expect(screen.getByText(/The crew has not been read/)).toBeTruthy();
    expect(screen.queryByText(/No crew recruited yet/)).toBeNull();
  });
});

describe('the casting board before the castings are read', () => {
  it('shows roles as unknown, offers no casting and prints nothing after a failed read', async () => {
    t.castings.mockRejectedValue(new Error('offline'));
    render(<CastingBoard crew={[]} />);
    await screen.findByText(/Could not read who is cast/);
    fireEvent.click(screen.getByRole('button', { name: /MAYA/ }));
    expect(screen.getByText('unknown')).toBeTruthy();
    expect(screen.queryByText('open')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Assign crew' })).toBeNull();
    expect(screen.queryByRole('link', { name: /casting call/i })).toBeNull();
    expect(screen.getByText('no casting from shortlist')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Print suite/ }));
    fireEvent.click(screen.getByRole('button', { name: /Print \/ PDF/ }));
    expect(t.print).not.toHaveBeenCalled();
    expect(t.toast).toHaveBeenCalledWith(expect.stringContaining('not been read'), 'error');
  });
  it('offers casting and printing once they are read', async () => {
    t.castings.mockResolvedValue({});
    render(<CastingBoard crew={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /MAYA/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Assign crew' })).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Print suite/ }));
    fireEvent.click(screen.getByRole('button', { name: /Print \/ PDF/ }));
    expect(t.print).toHaveBeenCalled();
  });
  it.each([
    ['every role’s notes', t.allNotes],
    ['every role’s shortlist', t.allCands],
  ])('refuses to print a sheet missing %s, and prints it after Retry', async (what, read) => {
    t.castings.mockResolvedValue({});
    read.mockRejectedValue(new Error('offline')); // every read until Retry: the board reads again as things arrive
    render(<CastingBoard crew={[]} />);
    await screen.findByText(new RegExp(`Could not read ${what}`));
    printSheet();
    expect(t.print).not.toHaveBeenCalled();
    expect(t.toast).toHaveBeenCalledWith(expect.stringContaining('incomplete'), 'error');
    read.mockResolvedValue([]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByText(/Could not read/)).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /Print \/ PDF/ }));
    expect(t.print).toHaveBeenCalled();
  });
});
