// @vitest-environment jsdom
// The next take is typed while the last one is still saving: the save must not wipe it.
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock('./useSettingsList', () => ({ useSettingsList: () => ({ items: [], shown: [], save: h.save, remove: vi.fn(), canWrite: true, readOnlyReason: null }) }));
vi.mock('./ReadOnlyNote', () => ({ ReadOnlyNote: () => null }));
vi.mock('./RecordLinks', () => ({ SceneLinkField: () => null, useRecordTargets: () => ({ scenes: [], sceneById: new Map() }) }));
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

afterEach(() => { cleanup(); vi.clearAllMocks(); });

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
