// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ToolState } from '@/lib/os/progress';

const state = vi.hoisted(() => ({ failed: false, save: vi.fn(async () => {}) }));
vi.mock('@/lib/os/uiPrefs', () => ({
  useUiPrefs: () => ({ prefs: { seen_tools: ['stripboard'], dismissed: [] }, loaded: true, failed: state.failed, save: state.save }),
}));
import { ToolIntro } from './ToolIntro';

const tool = { id: 'script', label: 'Day out of days', blurb: 'Who works when.', unlocked: true, phaseIndex: 1, phaseLabel: 'Pre', early: false } as unknown as ToolState;

afterEach(() => { cleanup(); state.failed = false; state.save.mockClear(); });

describe('ToolIntro', () => {
  it('adds to the stored list when dismissed', () => {
    render(<ToolIntro tool={tool} />);
    fireEvent.click(screen.getByRole('button'));
    expect(state.save).toHaveBeenCalledWith({ seen_tools: ['stripboard', 'script'] });
  });
  it('shows nothing, so saves nothing, when the preferences could not be read', () => {
    state.failed = true;
    const { container } = render(<ToolIntro tool={tool} />);
    expect(container.firstChild).toBeNull();
    expect(state.save).not.toHaveBeenCalled();
  });
});
