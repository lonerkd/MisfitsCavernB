// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

const toast = vi.fn();
const confirm = vi.fn();
const upsert = vi.fn();
const del = vi.fn();
let rows: Array<Record<string, unknown>> = [];
let onChange: () => void = () => {};
let kinds = new Set<string>(['permits']);
let kindsGate: Promise<Set<string>> | null = null;

vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1', settings: null } }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => confirm }));
vi.mock('@/lib/supabase/productionRecords', () => ({
  listRecords: async () => rows,
  upsertRecords: (...a: unknown[]) => upsert(...a),
  deleteRecords: (...a: unknown[]) => del(...a),
  myRecordKinds: async () => kindsGate ?? kinds,
  subscribeToRecords: (_p: string, _k: string, cb: () => void) => { onChange = cb; return () => {}; },
}));
import { MONEY_ONLY, NOT_YOURS, READ_ONLY, SAFETY_ONLY, readOnlyReason, saveFailureMessage, useSettingsList } from './useSettingsList';
import { peekUndo, undoLast, clearUndo } from '@/lib/os/undo';

const permit = (id: string) => ({ id, location: `L${id}`, permitType: 'film', issuedBy: 'city', expiry: '', status: 'pending' as const });
const load = async () => {
  const hook = renderHook(() => useSettingsList('permits'));
  await waitFor(() => expect(hook.result.current.items.length).toBe(rows.length));
  return hook;
};

beforeEach(() => { kinds = new Set(['permits']); kindsGate = null; rows = [permit('a'), permit('b')]; upsert.mockResolvedValue(undefined); del.mockResolvedValue(undefined); confirm.mockResolvedValue(true); });
afterEach(() => { cleanup(); clearUndo(); localStorage.clear(); vi.clearAllMocks(); });

describe('useSettingsList', () => {
  it('reads the project’s records of its kind; none is an empty list, not an error', async () => {
    expect((await load()).result.current.items.map((i) => i.id)).toEqual(['a', 'b']);
    rows = [];
    expect((await load()).result.current.items).toEqual([]);
  });

  it('saving writes only the new record, and says true', async () => {
    const { result } = await load();
    let ok = false;
    await act(async () => { ok = await result.current.save([...result.current.items, permit('c')]); });
    expect(ok).toBe(true);
    expect(upsert).toHaveBeenCalledWith('p1', 'permits', [permit('c')]);
    expect(del).toHaveBeenCalledWith('p1', 'permits', []);
    expect(result.current.items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('changing one record writes that one only', async () => {
    const { result } = await load();
    await act(async () => { await result.current.save(result.current.items.map((i) => (i.id === 'b' ? { ...i, status: 'approved' as const } : i))); });
    expect(upsert).toHaveBeenCalledWith('p1', 'permits', [{ ...permit('b'), status: 'approved' }]);
  });

  it('a refused save tells the person and says false', async () => {
    upsert.mockRejectedValue(new Error('new row violates row-level security policy'));
    const { result } = await load();
    let ok = true;
    await act(async () => { ok = await result.current.save([permit('z')]); });
    expect(ok).toBe(false);
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/this tool’s department/), 'error');
  });

  it('a permission refusal from the database says who may save, not "check your connection"', () => {
    expect(saveFailureMessage({ code: '42501', message: 'new row violates row-level security policy for table "production_records"' })).toMatch(/this tool’s department/);
    expect(saveFailureMessage(new Error('Network down'))).toBe('Network down');
    expect(saveFailureMessage('boom')).toMatch(/could not save/i);
  });

  it('a failure with no message still says something', async () => {
    upsert.mockRejectedValue('boom');
    const { result } = await load();
    await act(async () => { await result.current.save([permit('z')]); });
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/could not save/i), 'error');
  });

  it('remove asks first; "no" deletes nothing, "yes" removes only that record', async () => {
    const { result } = await load();
    confirm.mockResolvedValueOnce(false);
    await act(async () => { await result.current.remove('a', 'this permit'); });
    expect(del).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('this permit'), danger: true }));
    await act(async () => { await result.current.remove('a'); });
    expect(del).toHaveBeenCalledWith('p1', 'permits', ['a']);
  });

  it('a save can be taken back: a removed record is written again, an added one is removed again', async () => {
    const { result } = await load();
    await act(async () => { await result.current.remove('a'); });
    expect(peekUndo('')?.label).toBe('Removed an entry');
    upsert.mockClear(); del.mockClear();
    await act(async () => { await undoLast(''); });
    expect(upsert).toHaveBeenCalledWith('p1', 'permits', [permit('a')]);
    expect(del).toHaveBeenCalledWith('p1', 'permits', []);
    await act(async () => { await result.current.save([...result.current.items, permit('n')]); });
    expect(peekUndo('')?.label).toBe('Added an entry');
    del.mockClear();
    await act(async () => { await undoLast(''); });
    expect(del).toHaveBeenCalledWith('p1', 'permits', ['n']);
  });

  it('offline: the save is kept on this device, shown at once, and sent when the connection returns', async () => {
    upsert.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const { result } = await load();
    let ok = false;
    await act(async () => { ok = await result.current.save([...result.current.items, permit('c')]); });
    expect(ok).toBe(true);
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/saved on this device/i), 'info');
    expect(result.current.items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
    expect(JSON.parse(localStorage.getItem('mc_record_queue') ?? '[]')).toHaveLength(1);
    upsert.mockClear();
    await act(async () => { window.dispatchEvent(new Event('online')); });
    await waitFor(() => expect(upsert).toHaveBeenCalledWith('p1', 'permits', [permit('c')]));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('mc_record_queue') ?? '[]')).toHaveLength(0));
  });

  it('a refusal is not queued: it is told, not hidden', async () => {
    upsert.mockRejectedValueOnce({ code: '42501', message: 'row-level security' });
    const { result } = await load();
    await act(async () => { await result.current.save([permit('z')]); });
    expect(localStorage.getItem('mc_record_queue')).toBeNull();
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/this tool’s department/), 'error');
  });

  it('a failed save leaves nothing to undo', async () => {
    upsert.mockRejectedValue(new Error('no'));
    const { result } = await load();
    await act(async () => { await result.current.save([permit('z')]); });
    expect(peekUndo('')).toBeUndefined();
  });

  it('a change by someone else refreshes the list', async () => {
    const { result } = await load();
    rows = [permit('a'), permit('b'), permit('c')];
    await act(async () => { onChange(); });
    await waitFor(() => expect(result.current.items.map((i) => i.id)).toEqual(['a', 'b', 'c']));
  });

  it('a second save while the first is still going is ignored, and the person is told', async () => {
    let release: () => void = () => {};
    upsert.mockReturnValue(new Promise<void>((r) => { release = r; }));
    const { result } = await load();
    let first: Promise<boolean> = Promise.resolve(false);
    let second = true;
    await act(async () => {
      first = result.current.save([permit('x')]);
      second = await result.current.save([permit('y')]);
    });
    expect(second).toBe(false);
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/still saving/i), 'info');
    await act(async () => { release(); await first; });
    expect(upsert).toHaveBeenCalledTimes(1);
  });
  it('in another department’s tool, canWrite is false and a save is refused before it is sent, with the reason', async () => {
    kinds = new Set(['soundReports']);
    const { result } = await load();
    await waitFor(() => expect(result.current.canWrite).toBe(false));
    let ok = true;
    await act(async () => { ok = await result.current.save([...result.current.items, permit('c')]); });
    expect(ok).toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/department/), 'error');
  });
  it('while the permission is still being asked, no form is offered and no reason is guessed', async () => {
    let answer!: (k: Set<string>) => void;
    kindsGate = new Promise<Set<string>>((r) => { answer = r; });
    const { result } = renderHook(() => useSettingsList('permits'));
    // Unknown is not yes: the Add form must not show and then detach when the answer lands.
    expect(result.current.canWrite).toBe(false);
    expect(result.current.readOnlyReason).toBeNull();
    await act(async () => { answer(new Set(['permits'])); });
    await waitFor(() => expect(result.current.canWrite).toBe(true));
  });
  it('the reason fits the reader: a viewer is not told to ask for a craft, a money tool names the budget', () => {
    expect(readOnlyReason('cameraReports', new Set())).toBe(READ_ONLY);
    expect(readOnlyReason('purchaseOrders', new Set(['soundReports']))).toBe(MONEY_ONLY);
    expect(readOnlyReason('cameraReports', new Set(['soundReports']))).toBe(NOT_YOURS);
    expect(readOnlyReason('cameraReports', new Set(['safety']))).toBe(SAFETY_ONLY);
  });
});
