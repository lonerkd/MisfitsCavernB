// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const t = vi.hoisted(() => ({ list: vi.fn() }));
const lib = vi.hoisted(() => ({ images: vi.fn(), tapes: vi.fn(), forget: vi.fn(), photos: vi.fn(async (): Promise<Record<string, unknown[]>> => ({})), detach: vi.fn() }));
const toast = vi.hoisted(() => () => {});
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => true }));
vi.mock('@/components/google/GoogleContactPicker', () => ({ GoogleContactPicker: () => null }));
vi.mock('@/lib/supabase/casting', () => ({
  listCandidates: t.list, listCandidatePhotos: lib.photos, forgetSharedReads: lib.forget, detachCandidatePhoto: lib.detach, listCandidateTapes: async () => ({}), listLibraryImages: lib.images, listLibraryTapes: lib.tapes,
  CANDIDATE_STATUSES: ['shortlisted', 'callback', 'passed'],
}));
vi.mock('@/lib/os/undo', () => ({ pushUndo: vi.fn(), undoOrigin: () => null }));
const undo = vi.hoisted(() => ({ delete: vi.fn() }));
vi.mock('@/lib/os/undo-rows', () => ({ captureRows: vi.fn(), restoreRows: vi.fn(), undoableDelete: undo.delete }));
vi.mock('./CandidateCompare', () => ({ CandidateCompare: () => null }));
vi.mock('./TapePlayer', () => ({ TapePlayer: () => null }));
vi.mock('./TapeRequests', () => ({ TapeRequests: () => null }));
import { CandidateShortlist } from './CandidateShortlist';

afterEach(() => { cleanup(); vi.resetAllMocks(); });

const empty = 'No one shortlisted for this role yet.';
const ana = { id: 'c1', name: 'Ana Reyes', status: 'shortlisted', reel_url: null, note: null, user_id: null, character_id: null };
const view = (character: string) => <CandidateShortlist projectId="p" character={character} userId="u" canEdit={false} crew={[]} />;

describe('the shortlist when it cannot be read', () => {
  it('says the read failed rather than that no one is shortlisted, and Retry reads it', async () => {
    t.list.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([ana]);
    render(view('MAYA'));
    await screen.findByText('Could not read the shortlist for this role.');
    expect(screen.queryByText(empty)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Ana Reyes');
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('shows no empty text before a read succeeds, nor the last role’s people for the next one', async () => {
    t.list.mockResolvedValueOnce([ana]).mockReturnValue(new Promise(() => {}));
    const r = render(view('MAYA'));
    await screen.findByText('Ana Reyes');
    r.rerender(view('LUIS'));
    expect(screen.queryByText('Ana Reyes')).toBeNull();
    expect(screen.queryByText(empty)).toBeNull();
  });
  it('says no one is shortlisted once an empty list is read', async () => {
    t.list.mockResolvedValue([]);
    render(view('MAYA'));
    await waitFor(() => expect(screen.getByText(empty)).toBeTruthy());
  });
});

describe('the library when it cannot be read', () => {
  it('is not offered as an empty library', async () => {
    t.list.mockResolvedValue([ana]);
    lib.images.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([]);
    lib.tapes.mockResolvedValue([]);
    render(<CandidateShortlist projectId="p" character="MAYA" userId="u" canEdit crew={[]} />);
    expect((await screen.findByRole('alert')).textContent).toContain('Could not read the library');
    expect(screen.queryByText('No images in the library')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('No images in the library');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('undoing a removed photo', () => {
  it('forgets the shared read before reading again, so a second quick undo is not shown the first one’s list', async () => {
    t.list.mockResolvedValue([ana]);
    lib.images.mockResolvedValue([]); lib.tapes.mockResolvedValue([]);
    lib.photos.mockResolvedValue({ c1: [{ media_id: 'm1', title: 'one.jpg', url: null }] });
    let after: (() => Promise<void>) | undefined;
    undo.delete.mockImplementation(async (o: { remove: () => Promise<unknown>; after: () => Promise<void> }) => { await o.remove(); after = o.after; });
    render(<CandidateShortlist projectId="p" character="MAYA" userId="u" canEdit crew={[]} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Remove photo one.jpg from Ana Reyes' }));
    await waitFor(() => expect(after).toBeTruthy());
    lib.forget.mockClear(); lib.photos.mockClear();
    await after!();
    expect(lib.forget).toHaveBeenCalled();
    expect(lib.forget.mock.invocationCallOrder[0]).toBeLessThan(lib.photos.mock.invocationCallOrder[0]);
  });
});
