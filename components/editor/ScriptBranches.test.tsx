// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScriptBranches } from './ScriptBranches';

const h = vi.hoisted(() => ({ family: vi.fn(), sides: vi.fn(), mark: vi.fn() }));
vi.mock('@/lib/scriptos/branches', () => ({ readBranchFamily: h.family, readMergeSides: h.sides, markMerged: h.mark, createBranch: vi.fn() }));
vi.mock('@/lib/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));

const BASE = 'INT. KITCHEN - DAY\n\nMaya waits.\n';
const THEIRS = 'INT. KITCHEN - DAY\n\nMaya leaves.\n';
const script = { id: 's1', title: 'Kitchen', project_id: 'p1' };

describe('ScriptBranches', () => {
  beforeEach(() => {
    h.family.mockReset().mockResolvedValue({ source: null, branches: [{ id: 'b1', title: 'Pass', updatedAt: '2026-12-01' }] });
    h.sides.mockReset().mockResolvedValue({ theirs: THEIRS, base: BASE, branchId: 'b1' });
    h.mark.mockReset().mockResolvedValue(undefined);
  });
  afterEach(cleanup);

  it('cannot branch until the branches have been read', async () => {
    let read = (_: unknown) => {};
    h.family.mockReturnValue(new Promise((r) => { read = r; }));
    render(<ScriptBranches script={script} content={BASE} onApply={vi.fn()} onOpen={vi.fn()} toast={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Branch this script' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    read({ source: null, branches: [] });
    await waitFor(() => expect(button.disabled).toBe(false));
  });

  it('takes the merge record back with a keyboard undo, and restores it on redo', async () => {
    const onApply = vi.fn();
    const props = { script, onApply, onOpen: vi.fn(), toast: vi.fn() };
    const view = render(<ScriptBranches {...props} content={BASE} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Merge Pass into this script' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(onApply).toHaveBeenCalledWith(THEIRS));
    expect(h.mark.mock.calls).toEqual([['b1', THEIRS]]);

    view.rerender(<ScriptBranches {...props} content={THEIRS} />);
    view.rerender(<ScriptBranches {...props} content={BASE} />);
    await waitFor(() => expect(h.mark.mock.lastCall).toEqual(['b1', BASE]));
    view.rerender(<ScriptBranches {...props} content={THEIRS} />);
    await waitFor(() => expect(h.mark.mock.lastCall).toEqual(['b1', THEIRS]));
    expect(h.mark).toHaveBeenCalledTimes(3);
  });
});
