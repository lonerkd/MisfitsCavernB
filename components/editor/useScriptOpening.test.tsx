// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { StoredScript } from '@/lib/scriptos/storage';

vi.mock('@/lib/scriptos/storage', () => ({
  getAllScripts: vi.fn(async () => []),
  getScript: vi.fn(async () => null),
  createNewScript: vi.fn(async () => null),
  setCurrentScriptId: vi.fn(),
  rememberedScriptId: vi.fn(() => null),
  listScriptChoices: vi.fn(async () => []),
}));
vi.mock('@/lib/supabase/scripts', () => ({
  createProjectScript: vi.fn(async () => null),
  latestScriptId: vi.fn(async () => null),
}));
vi.mock('@/lib/scriptos/titlepage', () => ({
  loadTitlePage: vi.fn(async () => ({})),
  withScriptTitle: vi.fn((tp: unknown) => tp),
}));
vi.mock('@/lib/scriptos/bible', () => ({ loadCharacterProfiles: vi.fn(async () => []) }));
vi.mock('@/lib/os', () => ({
  awaitOSUser: vi.fn(async () => null),
  osState: vi.fn(() => ({ project: { active: null } })),
  studioScriptPrefKey: vi.fn((id: string) => `studio-script-${id}`),
}));
vi.mock('@/lib/hooks/useDeviceValue', () => ({
  readDeviceValue: vi.fn(() => null),
  writeDeviceValue: vi.fn(),
}));
vi.mock('@/lib/formats/formats', () => ({
  defaultScriptFormat: vi.fn(() => 'feature'),
  findFormat: vi.fn(() => null),
  loadFormats: vi.fn(async () => []),
}));
vi.mock('@/lib/supabase/audit', () => ({ logAuditAction: vi.fn() }));

import { useScriptOpening } from './useScriptOpening';

const scriptA = { id: 'a', title: 'A', content: 'words just typed' } as StoredScript;
const scriptB = { id: 'b', title: 'B', content: 'other script' } as StoredScript;

function setup(flushSave: () => Promise<'saved' | 'device' | 'failed'>) {
  const toast = vi.fn();
  const setContent = vi.fn();
  const setCurrentScript = vi.fn();
  const utils = renderHook(() => useScriptOpening({
    currentScript: scriptA,
    activeProject: null,
    setCurrentScript,
    setContent,
    setScripts: vi.fn(),
    setTitlePage: vi.fn(),
    setCharProfiles: vi.fn(),
    setSessionStartWords: vi.fn(),
    setActiveView: vi.fn(),
    toast,
    toastRef: { current: toast },
    flushSave,
  }));
  return { ...utils, toast, setContent, setCurrentScript };
}

beforeEach(() => { vi.clearAllMocks(); window.history.replaceState(null, '', '/'); });

describe('flush-before-switch (Dec 12 2026 data loss)', () => {
  it('a failed flush blocks the switch and keeps the buffer', async () => {
    const flushSave = vi.fn(async () => 'failed' as const);
    const { result, setContent, setCurrentScript, toast } = setup(flushSave);
    let opened: boolean | undefined;
    await act(async () => { opened = await result.current.openScript(scriptB); });
    expect(flushSave).toHaveBeenCalledTimes(1);
    expect(opened).toBe(false);
    expect(setCurrentScript).not.toHaveBeenCalled();
    expect(setContent).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('not switched'), 'error');
  });

  it('an on-device-only flush still switches, and says so', async () => {
    const flushSave = vi.fn(async () => 'device' as const);
    const { result, setContent, toast } = setup(flushSave);
    let opened: boolean | undefined;
    await act(async () => { opened = await result.current.openScript(scriptB); });
    expect(opened).toBe(true);
    expect(setContent).toHaveBeenCalledWith('other script');
    expect(toast).toHaveBeenCalledWith(expect.stringContaining('Saved on this device'), 'info');
  });

  it('a clean flush switches without a toast', async () => {
    const flushSave = vi.fn(async () => 'saved' as const);
    const { result, setContent, toast } = setup(flushSave);
    await act(async () => { await result.current.openScript(scriptB); });
    expect(setContent).toHaveBeenCalledWith('other script');
    expect(toast).not.toHaveBeenCalled();
  });
});
