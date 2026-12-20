import { describe, it, expect } from 'vitest';
import { boardCardFor, boardChoices, lastDropBoard, rememberDropBoard } from './to-board';

const hit = (kind: Parameters<typeof boardCardFor>[0]['kind'], project_id: string | null = 'p') => ({ kind, id: `${kind}-1`, project_id });

describe('boardCardFor', () => {
  it('makes a thing card for the project’s things and a library card for its Library items', () => {
    for (const k of ['scene', 'location', 'task', 'document', 'item'] as const) expect(boardCardFor(hit(k), 'p')).toEqual({ entity_id: `${k}-1` });
    expect(boardCardFor(hit('media'), 'p')).toEqual({ media_id: 'media-1' });
  });
  it('offers nothing for scripts, projects, jobs, people, cut notes and a script’s character bible entries', () => {
    for (const k of ['script', 'project', 'job', 'person', 'note', 'character'] as const) expect(boardCardFor(hit(k), 'p')).toBeNull();
  });
  it('offers nothing from another project, or with no project open', () => {
    expect(boardCardFor(hit('scene', 'other'), 'p')).toBeNull();
    expect(boardCardFor(hit('scene'), null)).toBeNull();
    expect(boardCardFor(hit('scene', null), 'p')).toBeNull();
  });
});

describe('boardChoices', () => {
  const b = (id: string, updated_at: string, folded_at: string | null = null) => ({ id, name: id, updated_at, folded_at });
  it('leaves folded branches out and puts the newest edited first', () => {
    expect(boardChoices([b('a', '2026-12-01'), b('b', '2026-12-03'), b('c', '2026-12-05', '2026-12-06')], null).map((x) => x.id)).toEqual(['b', 'a']);
  });
  it('puts the board last dropped on first', () => {
    expect(boardChoices([b('a', '2026-12-01'), b('b', '2026-12-03')], 'a').map((x) => x.id)).toEqual(['a', 'b']);
  });
  it('remembers the last board per project', () => {
    expect(lastDropBoard('p1')).toBeNull();
    rememberDropBoard('p1', 'a');
    expect(lastDropBoard('p1')).toBe('a');
    expect(lastDropBoard('p2')).toBeNull();
  });
});
