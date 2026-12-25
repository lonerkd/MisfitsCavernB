// @vitest-environment jsdom
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const upsert = vi.fn();
const sceneRead = vi.hoisted(() => ({ status: 'ready' as 'loading' | 'ready' | 'error', reload: vi.fn() }));
vi.mock('../StudioContext', () => ({ useStudio: () => ({ project: { id: 'p1', settings: null } }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/ui/Confirm', () => ({ useConfirm: () => vi.fn() }));
vi.mock('./BreakdownByScene', () => ({ DEPARTMENT_CATEGORIES: { props: [], costume: [], makeup: [] }, FromTheBreakdown: () => null }));
vi.mock('@/lib/supabase/productionRecords', () => ({
  myRecordKinds: async () => ({ has: () => true }),
  listRecords: async () => [],
  upsertRecords: (...a: unknown[]) => upsert(...a),
  deleteRecords: async () => undefined,
  subscribeToRecords: () => () => {},
}));

const SCENES = [
  { id: 's12', scene_number: 12, heading: 'INT. KITCHEN - DAY', title: 'KITCHEN' },
  { id: 's14', scene_number: 14, heading: 'EXT. GARDEN - NIGHT', title: 'GARDEN' },
];
const CHARS = [{ id: 'c1', name: 'MAYA' }, { id: 'c2', name: 'ELI' }];
const sceneById = new Map(SCENES.map((s) => [s.id, s]));

vi.mock('@/lib/studio', () => ({
  useProjectScenes: () => ({ rows: sceneRead.status === 'ready' ? SCENES : [], status: sceneRead.status, reload: sceneRead.reload }),
  useCharacters: () => ({ rows: CHARS }),
}));
import { CharacterLinkField, LinkField, NotInSceneNote, SceneLinkField } from './RecordLinks';
import { CostumeView } from './CostumeView';

afterEach(() => { cleanup(); vi.clearAllMocks(); sceneRead.status = 'ready'; });

function Scene({ onChange }: { onChange: (v: { ids: string[]; text: string }) => void }) {
  const [v, setV] = useState<{ ids: string[]; text: string }>({ ids: [], text: '' });
  return <SceneLinkField scenes={SCENES} loading={false} failed={false} onRetry={() => {}} sceneById={sceneById} ids={v.ids} text={v.text} onChange={(n) => { setV(n); onChange(n); }} />;
}

describe('SceneLinkField', () => {
  it('links a scene chosen from the project, keeping its number as the label, and several can be linked', () => {
    const onChange = vi.fn();
    render(<Scene onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Scene: add a scene'), { target: { value: 's12' } });
    expect(onChange).toHaveBeenLastCalledWith({ ids: ['s12'], text: '12' });
    fireEvent.change(screen.getByLabelText('Scene: add a scene'), { target: { value: 's14' } });
    expect(onChange).toHaveBeenLastCalledWith({ ids: ['s12', 's14'], text: '12, 14' });
    // a linked scene is not offered twice
    expect(screen.queryByRole('option', { name: /^12 ·/ })).toBeNull();
  });

  it('unlinks a scene', () => {
    const onChange = vi.fn();
    render(<Scene onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Scene: add a scene'), { target: { value: 's12' } });
    fireEvent.click(screen.getByLabelText('Unlink scene 12'));
    expect(onChange).toHaveBeenLastCalledWith({ ids: [], text: '' });
  });

  it('a scene not written yet is a label with no link', () => {
    const onChange = vi.fn();
    render(<Scene onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Scene: add a scene'), { target: { value: '__other__' } });
    fireEvent.change(screen.getByLabelText('Scene (typed)'), { target: { value: '40 (reshoot)' } });
    expect(onChange).toHaveBeenLastCalledWith({ ids: [], text: '40 (reshoot)' });
  });
});

describe('CharacterLinkField', () => {
  it('links a character of the project and carries its name as the label', () => {
    const onChange = vi.fn();
    render(<CharacterLinkField characters={CHARS} id={null} text="" onChange={onChange} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'c2' } });
    expect(onChange).toHaveBeenCalledWith({ id: 'c2', text: 'ELI' });
  });

  it('a project with no characters yet falls back to typing a name', () => {
    const onChange = vi.fn();
    render(<CharacterLinkField characters={[]} id={null} text="" onChange={onChange} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Lead actress' } });
    expect(onChange).toHaveBeenCalledWith({ id: null, text: 'Lead actress' });
  });
});

describe('a view saves its links', () => {
  it('Costumes saves the linked character and scenes as real links, and the labels with them', async () => {
    upsert.mockResolvedValue(undefined);
    render(<CostumeView />);
    fireEvent.change(await screen.findByRole('combobox', { name: 'Character' }), { target: { value: 'c1' } });
    fireEvent.change(screen.getByLabelText('Scene: add a scene'), { target: { value: 's12' } });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));
    await waitFor(() => expect(upsert).toHaveBeenCalledTimes(1));
    expect(upsert.mock.calls[0][2]).toEqual([expect.objectContaining({ character: 'MAYA', character_id: 'c1', scene: '12', scene_ids: ['s12'] })]);
  });
});

describe('the scene list while the project’s scenes are still being read (3.37)', () => {
  // The list used to hold only "Choose a scene…" and "Other", so the first real-looking choice was "Other", not a scene.
  it('offers nothing to pick until they arrive, then the scenes', async () => {
    sceneRead.status = 'loading';
    const view = render(<CostumeView />);
    const select = await screen.findByLabelText<HTMLSelectElement>('Scene: add a scene');
    expect(select.disabled).toBe(true);
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['Loading scenes…']);
    sceneRead.status = 'ready';
    view.rerender(<CostumeView />);
    expect(select.disabled).toBe(false);
    expect(screen.getByRole('option', { name: /^12 ·/ })).toBeTruthy();
  });

  it('still lets a scene be typed when they cannot be read', async () => {
    sceneRead.status = 'error';
    render(<CostumeView />);
    const select = await screen.findByLabelText<HTMLSelectElement>('Scene: add a scene');
    // A read that failed is not a project with no scenes, so the field does not ask for a choice it cannot offer.
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['Scenes could not be read', 'Other (not written yet)…']);
    expect(screen.getByRole('alert').textContent).toContain('Could not load the scenes.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(sceneRead.reload).toHaveBeenCalled();
    fireEvent.change(select, { target: { value: '__other__' } });
    expect(screen.getByLabelText('Scene (typed)')).toBeTruthy();
  });
});

describe('NotInSceneNote', () => {
  const cast: Record<string, string[]> = { s12: ['MAYA'], s14: ['ELI'] };
  const t = { sceneById, characterById: new Map(CHARS.map((c) => [c.id, c])), castFor: (id: string) => cast[id] ?? [] } as unknown as Parameters<typeof NotInSceneNote>[0]['t'];

  it('says so when a look is for a scene its character is not in', () => {
    render(<NotInSceneNote record={{ scene_ids: ['s12', 's14'], character_id: 'c1' }} t={t} />);
    expect(screen.getByRole('note').textContent).toMatch(/MAYA is not in scene 14/);
  });

  it('says nothing when the character is in every linked scene, or nothing is linked', () => {
    render(<NotInSceneNote record={{ scene_ids: ['s12'], character_id: 'c1' }} t={t} />);
    render(<NotInSceneNote record={{ character: 'Lead actress' }} t={t} />);
    expect(screen.queryByRole('note')).toBeNull();
  });
});

describe('LinkField', () => {
  const PLACES = [{ id: 'l1', label: 'Warehouse' }, { id: 'l2', label: 'Diner', hint: '12 Main St' }];
  function Place({ onChange, start = { id: null, text: '' }, options = PLACES }: { onChange: (v: { id: string | null; text: string }) => void; start?: { id: string | null; text: string }; options?: typeof PLACES }) {
    const [v, setV] = useState(start);
    return <LinkField label="Location" options={options} id={v.id} text={v.text} onChange={(n) => { setV(n); onChange(n); }} />;
  }

  it('links a place picked from the project and carries its name as the label', () => {
    const change = vi.fn();
    render(<Place onChange={change} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'l2' } });
    expect(change).toHaveBeenLastCalledWith({ id: 'l2', text: 'Diner' });
    expect(screen.getByRole('option', { name: 'Diner (12 Main St)' })).toBeTruthy();
  });

  it('Other lets a person type a name, and a typed name that matches one place links it', () => {
    const change = vi.fn();
    render(<Place onChange={change} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '__other__' } });
    const box = screen.getByLabelText('Location (typed)');
    fireEvent.change(box, { target: { value: 'Bowling alley' } });
    expect(change).toHaveBeenLastCalledWith({ id: null, text: 'Bowling alley' });
    fireEvent.change(box, { target: { value: 'warehouse' } });
    expect(change).toHaveBeenLastCalledWith({ id: 'l1', text: 'warehouse' });
    expect(screen.getByRole('status').textContent).toContain('Linked to Warehouse');
  });

  it('a record saved with typed text and no link opens as typed text, and a project with no places falls back to typing', () => {
    render(<Place onChange={vi.fn()} start={{ id: null, text: 'Old barn' }} />);
    expect((screen.getByLabelText('Location (typed)') as HTMLInputElement).value).toBe('Old barn');
    cleanup();
    render(<Place onChange={vi.fn()} options={[]} />);
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByLabelText('Location (typed)')).toBeTruthy();
  });
});

describe('the scene field offers no retry unless the read failed (3.37)', () => {
  it.each(['loading', 'ready'] as const)('%s: no failure said', async (status) => {
    sceneRead.status = status;
    render(<CostumeView />);
    await screen.findByLabelText('Scene: add a scene');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});
