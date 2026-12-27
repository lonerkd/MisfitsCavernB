// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const h = vi.hoisted(() => ({
  row: null as string | null,
  record: { change: { action: 'renamed' }, rooms: [] } as Record<string, unknown>,
  others: { renamed: 1, failed: [] as string[] } as { renamed: number; failed?: string[] | null },
}));
vi.mock('@/lib/film/rename-character', () => ({ renameCharacterRow: vi.fn(async () => h.row) }));
vi.mock('@/lib/film/rename-location', async (orig) => ({ ...(await orig<typeof import('@/lib/film/rename-location')>()), renameLocationRecord: vi.fn(async () => h.record) }));
vi.mock('@/lib/film/rename-in-other-scripts', () => ({
  renameCharacterInOtherScripts: vi.fn(async () => h.others),
  renamePlaceInOtherScripts: vi.fn(async () => h.others),
}));
import { parseScript } from '@/lib/scriptos/parser';
import { useScriptRenames } from './useScriptRenames';

const text = 'INT. KITCHEN - NIGHT\n\nMARA\nTea?\n\nEXT. ROOF - DAY\n\nMARA\nNo.\n';
const lines = parseScript(text, 'screenplay').lines;

function setup(projectId: string | null = 'p1') {
  const setContent = vi.fn();
  const toast = vi.fn();
  const { result } = renderHook(() => useScriptRenames({
    content: text, lines, charStats: [{ name: 'MARA' }] as never, currentScript: { id: 's1', project_id: projectId } as never, setContent, toast,
  }));
  return { ...result.current, setContent, toast };
}

beforeEach(() => { h.row = null; h.record = { change: { action: 'renamed' }, rooms: [] }; h.others = { renamed: 1, failed: [] }; });

describe('useScriptRenames', () => {
  it('renames every cue, says how many and in how many other scripts', async () => {
    const r = setup();
    expect(await r.renameCharacter('MARA', 'Nadia')).toBeNull();
    expect(r.setContent.mock.calls[0][0]).toContain('NADIA\nTea?');
    expect(r.toast).toHaveBeenCalledWith('MARA is now NADIA (2 cues, and 1 other script)', 'success');
  });
  it('refuses a name the script already has, and leaves the text when the graph refuses', async () => {
    let r = setup();
    expect(await r.renameCharacter('MARA', 'mara ')).toBeNull();
    expect(r.setContent).not.toHaveBeenCalled();
    h.row = 'Only the owner renames characters.';
    r = setup();
    expect(await r.renameCharacter('MARA', 'NADIA')).toBe('Only the owner renames characters.');
    expect(r.setContent).not.toHaveBeenCalled();
  });
  it('says which other scripts kept the old name', async () => {
    h.others = { renamed: 0, failed: ['Pilot'] };
    const r = setup();
    await r.renameCharacter('MARA', 'NADIA');
    expect(r.toast).toHaveBeenCalledWith(expect.stringContaining('“Pilot” could not be changed'), 'error');
  });
  it('renames a place in every heading, and names a record left behind', async () => {
    h.record = { change: { action: 'choose', existing: 'DINER', leftBehind: 'KITCHEN' }, rooms: [] };
    const r = setup();
    expect(await r.renamePlace('KITCHEN', 'Diner')).toBeNull();
    expect(r.setContent.mock.calls[0][0]).toContain('INT. DINER - NIGHT');
    expect(r.toast).toHaveBeenCalledWith(expect.stringContaining('The record “KITCHEN” is still in Locations'), 'success');
  });
  it('names the rooms a rename leaves with no scenes', async () => {
    h.record = { change: { action: 'renamed' }, rooms: ['HOUSE - KITCHEN'] };
    const r = setup();
    await r.renamePlace('KITCHEN', 'Diner');
    expect(r.toast).toHaveBeenCalledWith(expect.stringContaining('“HOUSE - KITCHEN” still sits in Locations with no scenes'), 'success');
  });
  it('returns the record’s problem and finds nothing for a place with no heading', async () => {
    h.record = { problem: 'That place is locked.' };
    let r = setup();
    expect(await r.renamePlace('KITCHEN', 'DINER')).toBe('That place is locked.');
    r = setup(null);
    expect(await r.renamePlace('GARDEN', 'YARD')).toBe('No scene heading for GARDEN was found to rename.');
  });
});
