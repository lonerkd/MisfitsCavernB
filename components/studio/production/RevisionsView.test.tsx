// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const load = vi.fn();
let studio: Record<string, unknown> = {};
vi.mock('../StudioContext', () => ({ useStudio: () => studio }));
let notebook: { items: unknown[]; save: (n: unknown[]) => Promise<boolean>; canWrite: boolean } = { items: [], save: async () => true, canWrite: true };
vi.mock('./useSettingsList', () => ({ useSettingsList: () => notebook }));
vi.mock('@/lib/scriptos/revisions', async (orig) => ({ ...(await orig<typeof import('@/lib/scriptos/revisions')>()), loadRevisionsDB: (...a: unknown[]) => load(...a) }));
import { RevisionsView } from './RevisionsView';

const script = { id: 's1', title: 'Pilot', updated_at: null, format: null };
beforeEach(() => { studio = { project: { title: 'P', accent_color: null }, scripts: [script], scriptId: 's1', scriptsStatus: 'ready', scenes: { rows: [{ id: 'sc1', script_id: 's1', ordinal: 0, scene_number: 1, heading: 'INT. HARBOR - NIGHT' }, { id: 'loose', script_id: null, ordinal: 0, scene_number: 9, heading: 'EXT. ELSEWHERE - DAY' }] } };
  notebook = { items: [], save: async () => true, canWrite: true }; });
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('RevisionsView reads the editor\'s locked revisions', () => {
  it('lists them newest first with their colour, and links to the editor', async () => {
    load.mockResolvedValue([
      { id: 'a', colorIndex: 0, date: '2026-11-01T10:00:00Z', label: 'White Revision', snapshot: '' },
      { id: 'b', colorIndex: 1, date: '2026-11-05T10:00:00Z', label: 'Blue Revision', snapshot: '' },
    ]);
    render(<RevisionsView />);
    await waitFor(() => expect(screen.getByText('Blue Revision')).toBeTruthy());
    const labels = screen.getAllByText(/Revision$/).map((e) => e.textContent);
    expect(labels).toEqual(['Blue Revision', 'White Revision']);
    expect(screen.getByRole('link', { name: /open in the editor/i }).getAttribute('href')).toBe('/editor?script=s1');
  });

  it('the latest lock proposes a Changes the plan note for the scene it changed, and adds it only when asked', async () => {
    const saved: unknown[][] = [];
    notebook = { items: [], save: async (n) => { saved.push(n); return true; }, canWrite: true };
    load.mockResolvedValue([
      { id: 'a', colorIndex: 0, date: '2026-11-01T10:00:00Z', label: 'White Revision', snapshot: 'INT. HARBOR - NIGHT\n\nMAYA\nWe leave at dawn.\n' },
      { id: 'b', colorIndex: 1, date: '2026-11-05T10:00:00Z', label: 'Blue Revision', snapshot: 'INT. HARBOR - NIGHT\n\nMAYA\nWe leave tonight.\n' },
    ]);
    render(<RevisionsView />);
    const card = await screen.findByTestId('revision-proposal');
    expect(card.textContent).toContain('Blue revision: 1 scene changed');
    expect(card.textContent).toContain('Scene 1: INT. HARBOR - NIGHT');
    expect(card.textContent).not.toContain('ELSEWHERE');
    expect(saved).toHaveLength(0);
    (await screen.findByRole('button', { name: /changes the plan/i })).click();
    await waitFor(() => expect(saved).toHaveLength(1));
    expect((saved[0][0] as { change: boolean; revision_id: string; notified_at: null }).change).toBe(true);
    expect((saved[0][0] as { revision_id: string }).revision_id).toBe('b');
    expect((saved[0][0] as { notified_at: null }).notified_at).toBeNull();
  });

  it('none locked yet says how to lock one, not "error"', async () => {
    load.mockResolvedValue([]);
    render(<RevisionsView />);
    await waitFor(() => expect(screen.getByText('No locked revisions yet')).toBeTruthy());
  });

  it('a failed read is shown as a failure, not as an empty list', async () => {
    load.mockRejectedValue(new Error('permission denied'));
    render(<RevisionsView />);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('permission denied'));
    expect(screen.queryByText('No locked revisions yet')).toBeNull();
  });

  it('a project with no script says so', () => {
    studio = { project: { title: 'P', accent_color: null }, scripts: [], scriptId: null, scriptsStatus: 'ready' };
    render(<RevisionsView />);
    expect(screen.getByText('No script yet')).toBeTruthy();
    expect(load).not.toHaveBeenCalled();
  });
});
