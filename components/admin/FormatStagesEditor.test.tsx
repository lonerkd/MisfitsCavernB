// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { FormatStage } from '@/lib/os/phases';
import { FormatStagesEditor } from './FormatStagesEditor';

const confirm = vi.fn(async () => true);
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => confirm }));

afterEach(() => { cleanup(); confirm.mockClear(); });

const STAGES: FormatStage[] = [
  { id: 'storyboard', label: 'Storyboard', phase: 'pre-production', milestones: ['anim-board'] },
  { id: 'layout', label: 'Layout', phase: 'pre-production', milestones: ['anim-layout'] },
];

function Harness({ start = STAGES, onChange }: { start?: FormatStage[]; onChange: (s: FormatStage[]) => void }) {
  const [stages, setStages] = useState(start);
  return <FormatStagesEditor stages={stages} formatName="Anime" skipPhases={[]} skipMilestones={[]} onChange={(s) => { setStages(s); onChange(s); }} />;
}
const last = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls[fn.mock.calls.length - 1][0] as FormatStage[];

describe('editing a format’s stages', () => {
  it('adds a stage in the last one’s phase, names it and gives it a milestone', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a stage' }));
    fireEvent.change(screen.getByLabelText('Stage 3 name'), { target: { value: 'Animation' } });
    fireEvent.change(screen.getByLabelText('Stage 3 phase'), { target: { value: 'production' } });
    fireEvent.change(screen.getByLabelText('Add a milestone to stage 3'), { target: { value: 'anim-keys' } });
    expect(last(onChange)[2]).toEqual({ id: '', label: 'Animation', phase: 'production', milestones: ['anim-keys'] });
  });

  it('keeps the id on rename, reorders and takes a milestone out', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Stage 2 name'), { target: { value: 'Layouts' } });
    fireEvent.click(screen.getByRole('button', { name: 'Move stage 2 up' }));
    expect(last(onChange).map((s) => [s.id, s.label])).toEqual([['layout', 'Layouts'], ['storyboard', 'Storyboard']]);
    fireEvent.click(screen.getByRole('button', { name: 'Take Lay out every cut out of stage 1' }));
    expect(last(onChange)[0].milestones).toEqual([]);
  });

  it('removes a stage only once confirmed', async () => {
    const onChange = vi.fn();
    confirm.mockResolvedValueOnce(false);
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove stage 1' }));
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove stage 1' }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(last(onChange).map((s) => s.id)).toEqual(['layout']);
  });

  it('stops at twelve', () => {
    render(<Harness start={Array.from({ length: 12 }, (_, i) => ({ ...STAGES[0], id: `s${i}` }))} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Add a stage' })).toHaveProperty('disabled', true);
  });
});
