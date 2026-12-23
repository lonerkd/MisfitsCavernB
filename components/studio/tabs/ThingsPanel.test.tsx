// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const toast = vi.fn();
const addItem = vi.fn();
const patch = vi.fn();
const people = { rows: [] as Array<Record<string, string>> };
const studio = { scenes: { rows: [] as Array<{ id: string }> }, project: { id: 'p1', type: 'Podcast' as string | undefined, project_type: undefined as string | undefined, settings: {} as Record<string, unknown> }, isOwner: true, openCard: vi.fn() };
const rows = [{ id: 'i1', project_id: 'p1', kind: 'guest', label: 'Ada', fields: {}, sort_order: 0, created_by: null, updated_at: '' }];
const upsertLocal = vi.fn();
const sceneLinks = { rows: [] as Array<Record<string, string>> };
const addProposals = vi.fn();

vi.mock('../StudioContext', () => ({ useStudio: () => studio }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/lib/film/items', () => ({
  addItem: (...a: unknown[]) => addItem(...a),
  addProposals: (...a: unknown[]) => addProposals(...a),
  useItems: () => ({ rows, status: 'ready', error: null, reload: vi.fn(), upsertLocal, removeLocal: vi.fn() }),
}));
vi.mock('@/lib/studio', () => ({
  useCharacters: () => ({ rows: people.rows }),
  useSceneCharacters: () => ({ rows: sceneLinks.rows }),
}));
vi.mock('@/lib/supabase/progress', () => ({ patchProjectSettings: (...a: unknown[]) => patch(...a) }));

import { ThingsPanel } from './ThingsPanel';

beforeEach(() => { studio.isOwner = true; studio.project.type = 'Podcast'; studio.scenes.rows = []; people.rows = []; sceneLinks.rows = []; vi.clearAllMocks(); });
afterEach(cleanup);

describe('ThingsPanel', () => {
  it('lists a podcast’s kinds with what is in them, and opens an item’s card', () => {
    render(<ThingsPanel />);
    expect(screen.getByRole('region', { name: 'Episodes' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^Ada/ }));
    expect(studio.openCard).toHaveBeenCalledWith('i1');
  });

  it('says which questions each unit still lacks, per kind', () => {
    render(<ThingsPanel />);
    expect(screen.getByTestId('unit-coverage-guest').textContent).toContain('Who they are 0 of 1');
    expect(screen.getByRole('button', { name: /^Ada/ }).textContent).toContain('needs Who they are, How to reach them');
    expect(screen.queryByTestId('unit-coverage-episode')).toBeNull();
  });

  it('reads the project\u2019s format from project_type, the database column', () => {
    studio.project.type = undefined; studio.project.project_type = 'Podcast';
    render(<ThingsPanel />);
    expect(screen.getByRole('region', { name: 'Episodes' })).toBeTruthy();
    studio.project.project_type = undefined;
  });

  it('adds an item under its kind, after the last one', async () => {
    addItem.mockResolvedValue({ item: { ...rows[0], id: 'i2', label: 'Grace' } });
    render(<ThingsPanel />);
    fireEvent.change(screen.getByLabelText('Add guest'), { target: { value: ' Grace ' } });
    fireEvent.click(within(screen.getByRole('region', { name: 'Guests' })).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(addItem).toHaveBeenCalledWith('p1', 'guest', 'Grace', {}, 1));
    expect(upsertLocal).toHaveBeenCalled();
  });

  it('says so when an add fails', async () => {
    addItem.mockResolvedValue({ error: 'nope' });
    render(<ThingsPanel />);
    fireEvent.change(screen.getByLabelText('Add episode'), { target: { value: 'Pilot' } });
    fireEvent.click(within(screen.getByRole('region', { name: 'Episodes' })).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith('Could not add it: nope', 'error'));
  });

  it('lets the owner add a kind of their own, and refuses a built-in name', async () => {
    patch.mockResolvedValue({});
    render(<ThingsPanel />);
    const box = screen.getByLabelText('A kind of your own');
    fireEvent.change(box, { target: { value: 'Scene' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add kind' }));
    expect(patch).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalled();
    fireEvent.change(box, { target: { value: 'Game Level' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add kind' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('p1', { kinds: [expect.objectContaining({ kind: 'game_level', plural: 'Game Levels' })] }));
    expect(await screen.findByRole('region', { name: 'Game Levels' })).toBeTruthy();
  });

  it('offers the script’s speakers as guests, and adds them with their scenes', async () => {
    studio.scenes.rows = [{ id: 's1' }, { id: 's2' }];
    people.rows = [{ id: 'g', name: 'GRACE' }];
    sceneLinks.rows = [{ scene_id: 's2', character_id: 'g' }];
    addProposals.mockResolvedValue({ items: [{ ...rows[0], id: 'i9', label: 'Grace' }] });
    render(<ThingsPanel />);
    expect(screen.getByRole('status').textContent).toContain('Grace');
    fireEvent.click(screen.getByRole('button', { name: 'Add as guests' }));
    await waitFor(() => expect(addProposals).toHaveBeenCalledWith('p1', [{ kind: 'guest', label: 'Grace', fields: {}, sceneIds: ['s2'] }], 1));
    expect(upsertLocal).toHaveBeenCalled();
  });

  it('lets the owner declare a field on their own kind, and saves it', async () => {
    patch.mockResolvedValue({});
    studio.project.settings = { kinds: [{ kind: 'level', label: 'Level', plural: 'Levels', fields: [] }] };
    render(<ThingsPanel />);
    fireEvent.change(screen.getByLabelText('New field for levels'), { target: { value: 'Par time' } });
    fireEvent.change(screen.getByLabelText('Field type'), { target: { value: 'number' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add field' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('p1', { kinds: [expect.objectContaining({ kind: 'level', fields: [{ key: 'par_time', label: 'Par time', type: 'number' }] })] }));
    expect(await screen.findByText(/Par time/)).toBeTruthy();
    studio.project.settings = {};
  });

  it('shows crew nothing on a film project that has no things yet', () => {
    studio.isOwner = false;
    studio.project.type = 'Feature';
    rows.length = 0;
    const { container } = render(<ThingsPanel />);
    expect(container.textContent).toBe('');
  });
});
