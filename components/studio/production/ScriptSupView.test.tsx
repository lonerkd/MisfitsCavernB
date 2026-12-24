// @vitest-environment jsdom
// The next take is typed while the last one is still saving: the save must not wipe it.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ save: vi.fn(), targets: { scenes: [] as unknown[], scenesLoading: false, scenesFailed: false }, reload: vi.fn() }));
vi.mock('./useSettingsList', () => ({ useSettingsList: () => ({ items: [], shown: [], save: h.save, remove: vi.fn(), canWrite: true, readOnlyReason: null }) }));
vi.mock('./ReadOnlyNote', () => ({ ReadOnlyNote: () => null }));
vi.mock('./RecordLinks', () => ({ SceneLinkField: () => null, useRecordTargets: () => ({ scenes: h.targets.scenes, scenesLoading: h.targets.scenesLoading, scenesFailed: h.targets.scenesFailed, reloadScenes: h.reload, sceneById: new Map() }) }));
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

afterEach(() => { cleanup(); vi.clearAllMocks(); h.targets.scenes = []; h.targets.scenesLoading = false; h.targets.scenesFailed = false; });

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

describe('ScriptSupView, the lined script panel', () => {
  const scene = { id: 's1', script_id: null, heading: 'INT. KITCHEN - NIGHT', title: null, scene_number: 1, ordinal: 1 };

  it('says the scenes are loading, not that there are none', () => {
    h.targets.scenesLoading = true;
    render(<ScriptSupView />);
    expect(screen.getByText(/Reading the project.s scenes/)).toBeTruthy();
    expect(screen.queryByText(/Add a scene to the project/)).toBeNull();
  });

  it('says the scenes could not be read, and offers to try again', () => {
    h.targets.scenesFailed = true;
    render(<ScriptSupView />);
    expect(screen.getByRole('alert').textContent).toContain('Could not load the scenes.');
    expect(screen.queryByText(/Add a scene to the project/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(h.reload).toHaveBeenCalled();
  });

  it('asks for a scene only when the project has none', () => {
    render(<ScriptSupView />);
    expect(screen.getByText(/Add a scene to the project/)).toBeTruthy();
  });

  it('shows the first scene, as its own list does, when no take exists yet', () => {
    h.targets.scenes = [scene];
    render(<ScriptSupView />);
    expect(screen.queryByText(/Add a scene to the project/)).toBeNull();
    expect((screen.getByLabelText('Scene to line') as HTMLSelectElement).value).toBe('s1');
  });
});
