// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ set: vi.fn() }));
const days = [{ id: 'd1', day_number: 1, shoot_date: '2026-11-03' }, { id: 'd2', day_number: 2, shoot_date: '2026-11-04' }];
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p', settings: {} }, scriptId: 's' }) }));
vi.mock('@/lib/os', () => ({ useProject: () => ({ refreshProject: vi.fn() }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/studio', () => ({ useShootDays: () => ({ rows: days, status: 'ready' }), useCallSheets: () => ({ rows: [] }), useCallSheetCalls: () => ({ rows: [] }) }));
vi.mock('@/lib/supabase/progress', () => ({ setMealPlan: h.set }));
vi.mock('@/lib/os/undo', () => ({ pushUndo: vi.fn(), undoOrigin: () => null, UndoRefused: class extends Error {} }));
vi.mock('../ToolHeader', () => ({ ToolHeader: () => null }));

import { CateringView } from './CateringView';

const vendor = () => screen.getByPlaceholderText('Caterer name') as HTMLInputElement;
const planDay = (n: number) => fireEvent.click(screen.getAllByRole('button', { name: /Plan meal/ })[n]);
const conflict = { status: 'conflict', plan: null };
afterEach(() => { cleanup(); vi.resetAllMocks(); });

describe('a meal plan save that is refused', () => {
  it('reopens its day with what was typed', async () => {
    h.set.mockResolvedValue(conflict);
    render(<CateringView />);
    planDay(0);
    fireEvent.change(vendor(), { target: { value: 'First' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByPlaceholderText('Caterer name') as HTMLInputElement).value).toBe('First');
  });

  it('does not take over an editor opened meanwhile', async () => {
    let answer!: (v: unknown) => void;
    h.set.mockReturnValue(new Promise((r) => { answer = r; }));
    render(<CateringView />);
    planDay(0);
    fireEvent.change(vendor(), { target: { value: 'First' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    planDay(1);
    fireEvent.change(vendor(), { target: { value: 'Second' } });
    answer(conflict);
    await new Promise((r) => setTimeout(r, 20));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(h.set).toHaveBeenLastCalledWith('p', '2', expect.objectContaining({ vendor: 'Second' }), null);
  });
});
