// @vitest-environment jsdom
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { computeProgress, EMPTY_SIGNALS } from '@/lib/os/progress';
import { ProgressContext } from './LockedTool';
import { StageHint } from './StageHint';

function renderHint(patch: Partial<typeof EMPTY_SIGNALS>) {
  const signals = { ...EMPTY_SIGNALS, status: 'concept', project_type: 'Short Film', ...patch };
  const state = { signals, progress: computeProgress(signals), loading: false, error: null } as never;
  return render(<ProgressContext.Provider value={state}><StageHint surface="boards" /></ProgressContext.Provider>);
}

describe('StageHint', () => {
  it('names the stage on an early project', () => {
    renderHint({ logline: true });
    expect(screen.getByText(/You are shaping/)).toBeTruthy();
  });
  it('stays quiet past Writing', () => {
    // Past Writing is the owner phase now: prep evidence alone no longer leaps the stage.
    const { container } = renderHint({ status: 'pre-production', scripts: 1, budget_lines: 1, locations: 1 });
    expect(container.textContent).toBe('');
  });
});
