// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import React, { useCallback, useState } from 'react';
import { StoryInterview } from './StoryInterview';
import type { StoryChoice } from '@/lib/story/useStoryChoice';

const api = vi.hoisted(() => ({ getInterview: vi.fn(), saveInterview: vi.fn() }));
vi.mock('@/lib/supabase/story', () => api);
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));

const base: StoryChoice = { projectId: 'p1', form: 'film', loaded: true, error: null, retry: () => {}, stored: null, shown: null, unsaved: false, answered: false, choose: async () => {}, noteSaved: () => {} };

/** Like the real hook: the first save stores the structure, which changes the choice. */
function Host() {
  const [stored, setStored] = useState<string | null>(null);
  const noteSaved = useCallback((s: { structureId?: string }) => { if (s.structureId) setStored(s.structureId); }, []);
  return <StoryInterview projectId="p1" choice={{ ...base, stored, shown: stored, noteSaved }} onApply={() => {}} />;
}

afterEach(() => { cleanup(); vi.useRealTimers(); api.getInterview.mockReset(); api.saveInterview.mockReset(); });

describe('StoryInterview', () => {
  it('saves what was typed while the first save was in flight', async () => {
    vi.useFakeTimers();
    api.getInterview.mockResolvedValue(null);
    let finish = () => {};
    api.saveInterview.mockReturnValueOnce(new Promise<void>((r) => { finish = r; })).mockResolvedValue(undefined);
    render(<Host />);
    await act(async () => {});
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'A keeper' } });
    await act(async () => { vi.advanceTimersByTime(600); });
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'A keeper loses the sea' } });
    await act(async () => { finish(); });
    expect(screen.queryByText('Saved')).toBeNull();
    await act(async () => { vi.advanceTimersByTime(600); });
    expect(api.saveInterview).toHaveBeenCalledTimes(2);
    expect(api.saveInterview.mock.calls[1][1].premise).toBe('A keeper loses the sea');
    expect(screen.getByText('Saved')).toBeTruthy();
  });

  it('shows a retry, not empty answers or a default, until both reads succeed', async () => {
    api.getInterview.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(null);
    const retry = vi.fn();
    const view = render(<StoryInterview projectId="p1" choice={base} onApply={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(retry).not.toHaveBeenCalled();
    expect(await screen.findByRole('textbox')).toBeTruthy();
    view.rerender(<StoryInterview projectId="p1" choice={{ ...base, loaded: false, error: 'offline', retry }} onApply={() => {}} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalled();
  });
});
