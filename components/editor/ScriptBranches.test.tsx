// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({
  readBranchFamily: vi.fn(),
  createBranch: vi.fn(),
  readMergeSides: vi.fn(),
  markMerged: vi.fn(),
}));
vi.mock('@/lib/scriptos/branches', () => api);

import { ScriptBranches, nextBranchTitle } from './ScriptBranches';

afterEach(cleanup);
beforeAll(() => {
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false, onchange: null })) as unknown as typeof window.matchMedia;
});

const BASE = 'INT. KITCHEN - DAY\n\nMARA\nMorning.\n\nEXT. ROOF - NIGHT\n\nLeo waits.';
const MINE = BASE.replace('Morning.', 'Morning, sunshine.');
const THEIRS = BASE.replace('Morning.', 'Go away.').replace('Leo waits.', 'Leo waits by the ledge.');
const SCRIPT = { id: 's1', title: 'Rooftops', project_id: 'p1' };
const BRANCH = { id: 'b1', title: 'Rooftops (branch 1)', updatedAt: '2026-12-04T10:00:00Z' };

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  api.readBranchFamily.mockResolvedValue({ source: null, branches: [BRANCH] });
  api.readMergeSides.mockResolvedValue({ theirs: THEIRS, base: BASE, branchId: 'b1' });
  api.markMerged.mockResolvedValue(undefined);
});

describe('Script branches', () => {
  it('lists the branches and makes a new one from the words on screen, then opens it', async () => {
    api.createBranch.mockResolvedValue('b2');
    const onOpen = vi.fn();
    const toast = vi.fn();
    render(<ScriptBranches script={SCRIPT} content={MINE} onApply={() => {}} onOpen={onOpen} toast={toast} />);
    expect(await screen.findByText('Rooftops (branch 1)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Branch this script' }));
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith('b2'));
    expect(api.createBranch).toHaveBeenCalledWith(SCRIPT, MINE, 'Rooftops (branch 2)');
  });

  it('merges a branch: an incoming change is offered, a clash must be picked before Merge, and the base moves on', async () => {
    const onApply = vi.fn();
    const toast = vi.fn();
    render(<ScriptBranches script={SCRIPT} content={MINE} onApply={onApply} onOpen={() => {}} toast={toast} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge Rooftops (branch 1) into this script' }));
    expect(await screen.findByRole('dialog', { name: /Merge “Rooftops \(branch 1\)” into this script/ })).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Take this change in EXT. ROOF - NIGHT' }).getAttribute('aria-checked')).toBe('true');
    const merge = screen.getByRole('button', { name: 'Merge' });
    expect(merge).toHaveProperty('disabled', true);
    expect(screen.getByText(/Pick a side in 1 clash/)).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Keep mine' }));
    expect(merge).toHaveProperty('disabled', false);
    fireEvent.click(merge);
    await waitFor(() => expect(onApply).toHaveBeenCalled());
    const merged = onApply.mock.calls[0][0] as string;
    expect(merged).toContain('Morning, sunshine.');
    expect(merged).toContain('Leo waits by the ledge.');
    expect(merged).not.toContain('Go away.');
    await waitFor(() => expect(api.markMerged).toHaveBeenCalledWith('b1', THEIRS));
  });

  it('a rejected incoming change stays out', async () => {
    const onApply = vi.fn();
    render(<ScriptBranches script={SCRIPT} content={MINE} onApply={onApply} onOpen={() => {}} toast={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge Rooftops (branch 1) into this script' }));
    fireEvent.click(await screen.findByRole('switch', { name: /Take this change/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Take theirs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(onApply).toHaveBeenCalled());
    expect(onApply.mock.calls[0][0]).toBe(BASE.replace('Morning.', 'Go away.'));
  });

  it('a branch offers to bring in its source’s changes, and says when there is nothing new', async () => {
    api.readBranchFamily.mockResolvedValue({ source: { id: 's0', title: 'Original', updatedAt: '' }, branches: [] });
    api.readMergeSides.mockResolvedValue({ theirs: BASE, base: BASE, branchId: 's1' });
    render(<ScriptBranches script={SCRIPT} content={MINE} onApply={() => {}} onOpen={() => {}} toast={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /Bring in its changes/ }));
    expect(await screen.findByText(/already holds every change from “Original”/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Merge' })).toBeNull();
  });

  it('changes nothing when the merge cannot be recorded', async () => {
    api.markMerged.mockRejectedValue(new Error('offline'));
    const onApply = vi.fn();
    const toast = vi.fn();
    render(<ScriptBranches script={SCRIPT} content={MINE} onApply={onApply} onOpen={() => {}} toast={toast} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge Rooftops (branch 1) into this script' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Both, mine first' }));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('Nothing was changed'), 'error'));
    expect(onApply).not.toHaveBeenCalled();
  });

  it('refuses when the other side changed while the dialog was open', async () => {
    const onApply = vi.fn();
    const toast = vi.fn();
    render(<ScriptBranches script={SCRIPT} content={MINE} onApply={onApply} onOpen={() => {}} toast={toast} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge Rooftops (branch 1) into this script' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Take theirs' }));
    const first = await api.readMergeSides.mock.results[0].value;
    api.readMergeSides.mockResolvedValueOnce({ ...first, theirs: `${first.theirs}
A co-writer's new line.` });
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('changed while the merge was open'), 'error'));
    expect(onApply).not.toHaveBeenCalled();
    expect(api.markMerged).not.toHaveBeenCalled();
  });

  it('Undo merge puts the text back and resets the branch, and is offered only while the merged words stand', async () => {
    const onApply = vi.fn();
    const toast = vi.fn();
    const { rerender } = render(<ScriptBranches script={SCRIPT} content={MINE} onApply={onApply} onOpen={() => {}} toast={toast} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge Rooftops (branch 1) into this script' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Take theirs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
    const merged = onApply.mock.calls[0][0] as string;
    expect(toast).toHaveBeenCalledWith('Merged 2 changes from “Rooftops (branch 1)”. Undo merge, under Branches, takes it back.', 'success');

    rerender(<ScriptBranches script={SCRIPT} content={merged} onApply={onApply} onOpen={() => {}} toast={toast} />);
    expect(await screen.findByRole('button', { name: 'Undo merge of “Rooftops (branch 1)”' })).toBeTruthy();
    rerender(<ScriptBranches script={SCRIPT} content={`${merged}\nmore`} onApply={onApply} onOpen={() => {}} toast={toast} />);
    expect(screen.queryByRole('button', { name: /Undo merge/ })).toBeNull();
    rerender(<ScriptBranches script={SCRIPT} content={merged} onApply={onApply} onOpen={() => {}} toast={toast} />);
    // Undo that cannot reset the branch changes nothing, and stays offered.
    api.markMerged.mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo merge of “Rooftops (branch 1)”' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringContaining('Could not undo the merge'), 'error'));
    expect(onApply).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Undo merge of “Rooftops (branch 1)”' }));
    await waitFor(() => expect(onApply).toHaveBeenLastCalledWith(MINE));
    expect(api.markMerged).toHaveBeenLastCalledWith('b1', BASE);
  });

  it('a bare undo that brings the old words back resets the branch too, so its changes are offered again', async () => {
    const onApply = vi.fn();
    const toast = vi.fn();
    const { rerender } = render(<ScriptBranches script={SCRIPT} content={MINE} onApply={onApply} onOpen={() => {}} toast={toast} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge Rooftops (branch 1) into this script' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Take theirs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(onApply).toHaveBeenCalledTimes(1));
    const merged = onApply.mock.calls[0][0] as string;
    rerender(<ScriptBranches script={SCRIPT} content={merged} onApply={onApply} onOpen={() => {}} toast={toast} />);
    api.markMerged.mockClear();
    rerender(<ScriptBranches script={SCRIPT} content={MINE} onApply={onApply} onOpen={() => {}} toast={toast} />);
    await waitFor(() => expect(api.markMerged).toHaveBeenCalledWith('b1', BASE));
    expect(screen.queryByRole('button', { name: /Undo merge/ })).toBeNull();
    expect(api.markMerged).toHaveBeenCalledTimes(1);
  });

  it('refuses to merge when the script changed while the dialog was open', async () => {
    const onApply = vi.fn();
    const toast = vi.fn();
    const { rerender } = render(<ScriptBranches script={SCRIPT} content={MINE} onApply={onApply} onOpen={() => {}} toast={toast} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge Rooftops (branch 1) into this script' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Keep mine' }));
    rerender(<ScriptBranches script={SCRIPT} content={`${MINE}\nA co-writer's line.`} onApply={onApply} onOpen={() => {}} toast={toast} />);
    fireEvent.click(screen.getByRole('button', { name: 'Merge' }));
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('changed while the merge was open'), 'error');
    expect(onApply).not.toHaveBeenCalled();
    expect(api.markMerged).not.toHaveBeenCalled();
  });

  it('names a new branch with the first number not in use', () => {
    expect(nextBranchTitle('R', [])).toBe('R (branch 1)');
    expect(nextBranchTitle('R', [{ title: 'R (branch 2)' }])).toBe('R (branch 1)');
    expect(nextBranchTitle('R', [{ title: 'R (branch 1)' }, { title: 'R (branch 2)' }])).toBe('R (branch 3)');
  });
});
