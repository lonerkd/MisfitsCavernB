// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { getWorld, saveWorld } from '@/lib/supabase/world';
import { WorldEditor } from './WorldEditor';

vi.mock('@/lib/supabase/world', () => ({ getWorld: vi.fn(), saveWorld: vi.fn() }));
const toast = vi.fn();
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/ui/PrintButton', () => ({ PrintButton: () => <button type="button">Print</button> }));

const getMock = vi.mocked(getWorld);
const saveMock = vi.mocked(saveWorld);
const stored = { projectId: 'p', locations: [{ id: 'l1', name: 'Harbour', description: '', mood: '' }], lore: [], rules: [], timeline: [] };

const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
const settle = async () => { await act(async () => { vi.advanceTimersByTime(900); await Promise.resolve(); await Promise.resolve(); }); };

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); saveMock.mockResolvedValue(undefined); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('WorldEditor', () => {
  it('a failed load never autosaves an empty world over the real one, and offers a retry', async () => {
    getMock.mockRejectedValueOnce(new Error('network down'));
    render(<WorldEditor projectId="p" />);
    await flush();
    await settle();
    expect(screen.getByRole('alert').textContent).toMatch(/didn’t load.*network down/);
    expect(saveMock).not.toHaveBeenCalled();

    getMock.mockResolvedValueOnce(stored);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await flush();
    expect(screen.getByText('Harbour')).toBeTruthy();
    await settle();
    expect(saveMock).not.toHaveBeenCalled(); // opening writes nothing
  });

  it('saves a change, and a refused save says so instead of looking saved', async () => {
    getMock.mockResolvedValueOnce(stored);
    saveMock.mockRejectedValueOnce(new Error('new row violates row-level security policy'));
    render(<WorldEditor projectId="p" />);
    await flush();
    fireEvent.change(screen.getByPlaceholderText('Location name'), { target: { value: 'Lighthouse' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Add' })[0]);
    await settle();
    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toMatch(/Not saved: new row violates/);
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/wasn’t saved/), 'error');

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await settle();
    expect(saveMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('someone who cannot write reads the world and nothing is saved', async () => {
    getMock.mockResolvedValueOnce(stored);
    render(<WorldEditor projectId="p" canEdit={false} />);
    await flush();
    expect(screen.getByText(/Only the project owner can change the world/)).toBeTruthy();
    expect(screen.getByPlaceholderText('Location name').matches(':disabled')).toBe(true);
    await settle();
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('its add rows can shrink on a phone: every flexing input may go below its default width', async () => {
    getMock.mockResolvedValueOnce(stored);
    render(<WorldEditor projectId="p" />);
    await flush();
    for (const label of ['Location name', 'Lore title', 'Rule', 'When', 'What']) {
      const el = (screen.queryByPlaceholderText(label) ?? screen.getByLabelText(label)) as HTMLElement;
      // The flexing box is the shared Input's wrapper.
      expect(el.parentElement!.style.minWidth).toBe('0px');
    }
    expect((screen.getByLabelText('World').firstElementChild as HTMLElement).style.gridTemplateColumns).toBe('minmax(0, 1fr)');
  });
});
