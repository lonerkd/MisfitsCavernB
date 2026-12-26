// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

const update = vi.fn(async () => {});
const setMuted = vi.fn();
let guidanceState = { off: false, projectOff: false, muted: false };
let step: Record<string, unknown> | null;

vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/studio/StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1', settings: {} }, isOwner: true }) }));
const progressState = vi.hoisted(() => ({ phased: true }));
const briefSpy = vi.hoisted(() => vi.fn());
vi.mock('@/components/progress/LockedTool', () => ({ useProgressContext: () => ({ signals: { project_type: 'Short' }, progress: { phased: progressState.phased, current: { id: 'production' } } }) }));
vi.mock('@/lib/os', () => ({ useCurrentUser: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/guides/useGuidance', () => ({ useGuidance: () => ({ state: guidanceState, setMuted }) }));
vi.mock('@/lib/guides/tool-guidance', () => ({ stepForTool: () => step, structureAnswer: (a: Record<string, unknown>) => (typeof a?.structure === 'string' ? a.structure : null) }));
const guideOpts = vi.fn();
vi.mock('@/lib/brief', () => ({ useProjectBrief: (...a: unknown[]) => { briefSpy(...a); return { answers: { structure: 'three-act' } }; } }));
vi.mock('./useGuideView', () => ({
  useGuideView: (...a: unknown[]) => (guideOpts(...a), { loaded: true, progressLoaded: true, progress: { done: [], hidden: false }, update, profile: {}, view: {} }),
}));

import { ToolGuidance } from './ToolGuidance';

beforeEach(() => {
  cleanup();
  update.mockClear(); setMuted.mockClear();
  guidanceState = { off: false, projectOff: false, muted: false };
  step = { id: 'budget', title: 'Set the budget', auto: false, text: { do: 'Enter the lines you know.', tip: 'Start with crew.' } };
});

describe('ToolGuidance', () => {
  it('says the step for this tool and ticks it by hand', async () => {
    render(<ToolGuidance view="money" />);
    expect(screen.getByText('Enter the lines you know.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /I did this/ }));
    await waitFor(() => expect(update).toHaveBeenCalledWith({ done: ['budget'] }));
  });
  it('gives a self-ticking step no button, and "Not now" hides it', () => {
    step = { ...step!, auto: true };
    render(<ToolGuidance view="money" />);
    expect(screen.queryByRole('button', { name: /I did this/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByTestId('tool-guidance')).toBeNull();
  });
  it('reads the guide with the brief\'s structure answer', () => {
    render(<ToolGuidance view="money" />);
    expect(guideOpts.mock.calls[0][2]).toMatchObject({ structure: 'three-act', format: 'Short' });
  });
  it('reads no phase of the brief in a project that has no phases (Notes)', () => {
    progressState.phased = false; briefSpy.mockClear();
    render(<ToolGuidance view="money" />);
    expect(briefSpy.mock.calls[0]).toEqual([null, "Short", null]);
    progressState.phased = true;
  });
  it('mutes the project from the tool', () => {
    render(<ToolGuidance view="money" />);
    fireEvent.click(screen.getByRole('button', { name: 'Mute for this project' }));
    expect(setMuted).toHaveBeenCalledWith(true);
  });
  it.each([{ off: true, projectOff: false, muted: false }, { off: false, projectOff: false, muted: true }])('shows nothing when guidance is off or muted', (s) => {
    guidanceState = s;
    render(<ToolGuidance view="money" />);
    expect(screen.queryByTestId('tool-guidance')).toBeNull();
  });
  it('shows nothing when no step belongs to this tool', () => {
    step = null;
    render(<ToolGuidance view="money" />);
    expect(screen.queryByTestId('tool-guidance')).toBeNull();
  });
});
