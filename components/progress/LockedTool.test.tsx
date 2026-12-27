// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LockedTool } from './LockedTool';
import type { ToolState } from '@/lib/os/progress';

afterEach(cleanup);

const tool = { id: 'budget', label: 'Budget', blurb: 'Plan the money.', place: { section: 'production', tool: 'money' }, phaseIndex: 1, phaseLabel: 'Prep', unlocked: false } as unknown as ToolState;

describe('LockedTool', () => {
  it('lets you open the tool anyway', () => {
    const onOpen = vi.fn();
    render(<LockedTool tool={tool} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open it now' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
  it('offers the phase only when there is one to show', () => {
    const onShowPhase = vi.fn();
    const { rerender } = render(<LockedTool tool={tool} onOpen={() => {}} />);
    expect(screen.queryByRole('button', { name: /milestones/ })).toBeNull();
    rerender(<LockedTool tool={tool} onOpen={() => {}} onShowPhase={onShowPhase} />);
    fireEvent.click(screen.getByRole('button', { name: /milestones/ }));
    expect(onShowPhase).toHaveBeenCalledTimes(1);
  });
});
