// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { parseScript } from '@/lib/scriptos/parser';
import { SceneNumberLock } from './SceneNumberLock';

let answer = true;
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => async () => answer }));

const SCRIPT = 'INT. KITCHEN - NIGHT\n\nCoffee.\n\nEXT. PIER - DAY\n\nBoats.\n';

function setup(content: string) {
  const apply = vi.fn();
  const toast = vi.fn();
  render(<SceneNumberLock content={content} lines={parseScript(content).lines} apply={apply} toast={toast} />);
  return { apply, toast };
}

describe('SceneNumberLock', () => {
  afterEach(cleanup);
  it('locks: writes each number into its heading', () => {
    const { apply, toast } = setup(SCRIPT);
    fireEvent.click(screen.getByRole('button', { name: 'Lock scene numbers' }));
    expect(apply).toHaveBeenCalledWith('INT. KITCHEN - NIGHT #1#\n\nCoffee.\n\nEXT. PIER - DAY #2#\n\nBoats.\n');
    expect(toast.mock.calls[0][0]).toMatch(/Scene numbers locked: 2 scenes/);
  });

  it('on a locked script, counts the added scenes and offers to unlock', async () => {
    const locked = 'INT. KITCHEN - NIGHT #1#\n\nCoffee.\n\nINT. HALL - NIGHT\n\nSteps.\n\nEXT. PIER - DAY #2#\n\nBoats.\n';
    const { apply } = setup(locked);
    expect(screen.getByText(/Numbers are locked\. 1 added scene has a letter\./)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Fix added scenes/ }));
    expect(apply).toHaveBeenLastCalledWith(locked.replace('INT. HALL - NIGHT', 'INT. HALL - NIGHT #1A#'));
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    await waitFor(() => expect(apply).toHaveBeenLastCalledWith(locked.replace(' #1#', '').replace(' #2#', '')));
  });

  it('does not unlock when the writer says no', async () => {
    answer = false;
    const { apply } = setup('INT. KITCHEN - NIGHT #1#\n\nCoffee.\n');
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    await new Promise((r) => setTimeout(r, 10));
    expect(apply).not.toHaveBeenCalled();
    answer = true;
  });
});
