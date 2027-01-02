// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const toast = vi.fn();
const listRecords = vi.fn();
const upsertRecords = vi.fn();
const myRecordKinds = vi.fn();
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/supabase/productionRecords', () => ({
  listRecords: (...a: unknown[]) => listRecords(...a),
  upsertRecords: (...a: unknown[]) => upsertRecords(...a),
  myRecordKinds: (...a: unknown[]) => myRecordKinds(...a),
}));
import { EditorRevisionProposal } from './EditorRevisionProposal';

const white = { id: 'a', colorIndex: 0, date: '2026-11-01T10:00:00Z', label: 'White Revision', snapshot: 'INT. HARBOR - NIGHT\n\nMAYA\nWe leave at dawn.\n' };
const stored = [{ id: 'sc1', ordinal: 0, scene_number: 1, heading: 'INT. HARBOR - NIGHT' }];
const blue = { id: 'b', colorIndex: 1, date: '2026-11-05T10:00:00Z', label: 'Blue Revision', snapshot: 'INT. HARBOR - NIGHT\n\nMAYA\nWe leave tonight.\n' };

beforeEach(() => {
  listRecords.mockResolvedValue([]);
  upsertRecords.mockResolvedValue(undefined);
  myRecordKinds.mockResolvedValue(new Set(['directorNotes']));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('the editor offers the note a new lock proposes', () => {
  it('shows what the newest lock changed and writes the note once, unsent, when pressed', async () => {
    render(<EditorRevisionProposal projectId="p1" scriptId="s1" format={null} revisions={[white, blue]} stored={stored} />);
    const card = await screen.findByTestId('revision-proposal');
    expect(card.textContent).toContain('Blue revision: 1 scene changed');
    expect(card.textContent).toContain('Scene 1: INT. HARBOR - NIGHT');
    expect(upsertRecords).not.toHaveBeenCalled();
    (await screen.findByRole('button', { name: /changes the plan/i })).click();
    await waitFor(() => expect(upsertRecords).toHaveBeenCalledTimes(1));
    const [pid, kind, [note]] = upsertRecords.mock.calls[0] as [string, string, Array<{ change: boolean; revision_id: string; notified_at: null; scene_ids: string[] }>];
    expect([pid, kind]).toEqual(['p1', 'directorNotes']);
    expect(note).toMatchObject({ change: true, revision_id: 'b', notified_at: null, scene_ids: ['sc1'] });
    await screen.findByText('Already in the Director’s notebook.');
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('Director’s notebook'), 'success');
  });

  it('says it is already there when the notebook holds the note for this lock', async () => {
    listRecords.mockResolvedValue([{ id: 'dn-1', revision_id: 'b' }]);
    render(<EditorRevisionProposal projectId="p1" scriptId="s1" format={null} revisions={[white, blue]} stored={stored} />);
    await screen.findByText('Already in the Director’s notebook.');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the change but no button to someone who cannot write the notebook', async () => {
    myRecordKinds.mockResolvedValue(new Set(['safety']));
    render(<EditorRevisionProposal projectId="p1" scriptId="s1" format={null} revisions={[white, blue]} stored={stored} />);
    await screen.findByTestId('revision-proposal');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('tells the person when the write is refused, and keeps the button', async () => {
    upsertRecords.mockRejectedValue(new Error('permission denied'));
    render(<EditorRevisionProposal projectId="p1" scriptId="s1" format={null} revisions={[white, blue]} stored={stored} />);
    (await screen.findByRole('button', { name: /changes the plan/i })).click();
    await waitFor(() => expect(toast).toHaveBeenCalledWith('permission denied', 'error'));
    expect(screen.getByRole('button', { name: /changes the plan/i })).toBeTruthy();
  });

  it('offers nothing with one lock, outside a project, for a lock kept only on this device, or when the read fails', async () => {
    const { container, rerender } = render(<EditorRevisionProposal projectId="p1" scriptId="s1" format={null} revisions={[white]} stored={stored} />);
    rerender(<EditorRevisionProposal projectId={null} scriptId="s1" format={null} revisions={[white, blue]} stored={stored} />);
    rerender(<EditorRevisionProposal projectId="p1" scriptId="s1" format={null} revisions={[white, { ...blue, id: 'rev-123' }]} stored={stored} />);
    expect(listRecords).not.toHaveBeenCalled();
    listRecords.mockRejectedValue(new Error('offline'));
    rerender(<EditorRevisionProposal projectId="p1" scriptId="s1" format={null} revisions={[white, blue]} stored={stored} />);
    await waitFor(() => expect(listRecords).toHaveBeenCalled());
    expect(container.textContent).toBe('');
  });

  it('names the scene the index holds now, so a lock straight after a scene sync is right', async () => {
    const { rerender } = render(<EditorRevisionProposal projectId="p1" scriptId="s1" format={null} revisions={[white, blue]} stored={[]} />);
    const card = await screen.findByTestId('revision-proposal');
    expect(card.textContent).not.toContain('INT. HARBOR - NIGHT');
    rerender(<EditorRevisionProposal projectId="p1" scriptId="s1" format={null} revisions={[white, blue]} stored={stored} />);
    await waitFor(() => expect(screen.getByTestId('revision-proposal').textContent).toContain('Scene 1: INT. HARBOR - NIGHT'));
  });
});
