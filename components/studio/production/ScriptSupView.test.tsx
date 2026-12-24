// @vitest-environment jsdom
// The next take is typed while the last one is still saving: the save must not wipe it.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({
  save: vi.fn(),
  reloadScenes: vi.fn(),
  targets: { scenes: [] as Array<Record<string, unknown>>, scenesLoading: false, scenesFailed: false },
}));
vi.mock('./useSettingsList', () => ({ useSettingsList: () => ({ items: [], shown: [], save: h.save, remove: vi.fn(), canWrite: true, readOnlyReason: null }) }));
vi.mock('./ReadOnlyNote', () => ({ ReadOnlyNote: () => null }));
vi.mock('./RecordLinks', () => ({ SceneLinkField: () => null, useRecordTargets: () => ({ ...h.targets, reloadScenes: h.reloadScenes, sceneById: new Map() }) }));
vi.mock('../StudioContext', () => ({ useStudio: () => ({ shots: { rows: [] }, media: { rows: [] } }) }));
vi.mock('@/lib/studio', () => ({ fetchScriptForReading: vi.fn(), useSignedUrls: () => ({}) }));
vi.mock('@/lib/studio/reading-context', () => ({ loadReadingContext: vi.fn() }));
vi.mock('../ToolHeader', () => ({ ToolHeader: () => null }));

import { ScriptSupView } from './ScriptSupView';

const take = () => screen.getByPlaceholderText('1A') as HTMLInputElement;
const log = () => fireEvent.click(screen.getByRole('button', { name: /Log/ }));
function pendingSave() {
  let finish!: (ok: boolean) => void;
  h.save.mockReturnValueOnce(new Promise<boolean>((r) => { finish = r; }));
  return (ok: boolean) => act(async () => finish(ok));
}

afterEach(() => { cleanup(); vi.clearAllMocks(); h.targets = { scenes: [], scenesLoading: false, scenesFailed: false }; });

const scene = (n: number) => ({ id: `s${n}`, script_id: null, scene_number: n, ordinal: n - 1, heading: `INT. ROOM ${n}`, title: '' });
const lined = () => screen.getByRole('region', { name: 'Lined script' });

describe('ScriptSupView, the lined script before a take exists', () => {
  it('says the scenes are loading, not that there are none', () => {
    h.targets.scenesLoading = true;
    render(<ScriptSupView />);
    expect(lined().textContent).toContain('Loading scenes…');
    expect(lined().textContent).not.toContain('Add a scene to the project');
  });

  it('lines the first scene when none is picked and no take exists', () => {
    h.targets.scenes = [scene(1), scene(2)];
    render(<ScriptSupView />);
    expect((screen.getByRole('combobox', { name: 'Scene to line' }) as HTMLSelectElement).value).toBe('s1');
    expect(lined().textContent).toContain('This scene has no lines in its script yet.');
  });

  it('asks for a scene only when the project has none', () => {
    render(<ScriptSupView />);
    expect(lined().textContent).toContain('Add a scene to the project');
  });

  it('says the scenes could not be read, and offers to try again', () => {
    h.targets.scenesFailed = true;
    render(<ScriptSupView />);
    expect(screen.getByRole('alert').textContent).toContain('Could not load the scenes.');
    expect(lined().textContent).not.toContain('Add a scene to the project');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(h.reloadScenes).toHaveBeenCalled();
  });
});

describe('ScriptSupView, logging a take', () => {
  it('keeps the next take typed while the last is still saving', async () => {
    const finish = pendingSave();
    render(<ScriptSupView />);
    fireEvent.change(take(), { target: { value: 'T1' } });
    log();
    expect(take().value).toBe('');
    fireEvent.change(take(), { target: { value: 'T2' } });
    await finish(true);
    expect(take().value).toBe('T2');
  });

  it('gives a refused take back to an untouched form', async () => {
    const finish = pendingSave();
    render(<ScriptSupView />);
    fireEvent.change(take(), { target: { value: 'T1' } });
    log();
    await finish(false);
    expect(take().value).toBe('T1');
  });
});
