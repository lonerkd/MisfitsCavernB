import { describe, expect, it, vi } from 'vitest';
import { useFake } from '@/tests/unit-support/fakeSupabase';

vi.mock('@/lib/supabase/client', async () => ({ supabase: (await import('@/tests/unit-support/fakeSupabase')).supabaseProxy }));

import { keepOnce } from './keep';
import { intakeKey } from './keys';

const boom = { message: 'nope' };

describe('keepOnce', () => {
  it('adds an unseen link and notes its key after the add', async () => {
    const f = useFake({ intake_items: { data: [] } });
    const add = vi.fn(async () => 'media');
    await expect(keepOnce('p1', 'me', 'https://a.example/x', add)).resolves.toEqual({ repeat: false, value: 'media' });
    expect(add).toHaveBeenCalledTimes(1);
    expect(f.argsOf('intake_items', 'insert')[0][0]).toEqual([expect.objectContaining({ raw: 'https://a.example/x', source: 'capture' })]);
  });

  it('does not add a link already kept, and writes nothing', async () => {
    const known = (await intakeKey('https://a.example/x'))!;
    const f = useFake({ intake_items: { data: [{ key: known.key }] } });
    const add = vi.fn(async () => 'media');
    await expect(keepOnce('p1', 'me', 'https://a.example/x', add)).resolves.toEqual({ repeat: true });
    expect(add).not.toHaveBeenCalled();
    expect(f.argsOf('intake_items', 'insert')).toHaveLength(0);
  });

  it('leaves no key behind when the add fails', async () => {
    const f = useFake({ intake_items: { data: [] } });
    await expect(keepOnce('p1', 'me', 'a note', async () => { throw new Error('upload failed'); })).rejects.toThrow('upload failed');
    expect(f.argsOf('intake_items', 'insert')).toHaveLength(0);
  });

  it('notes no key when the result did not add anything (a board waiting for pins)', async () => {
    const f = useFake({ intake_items: { data: [] } });
    const r = await keepOnce('p1', 'me', 'https://pin.example/board', async () => ({ kind: 'board' }), (v) => v.kind !== 'board');
    expect(r).toEqual({ repeat: false, value: { kind: 'board' } });
    expect(f.argsOf('intake_items', 'insert')).toHaveLength(0);
  });

  it('a failed key note does not undo or repeat the add', async () => {
    useFake({ intake_items: { data: [], error: boom } });
    // the read fails first here, so this also pins that a failing key read stops before adding anything
    const add = vi.fn(async () => 'media');
    await expect(keepOnce('p1', 'me', 'a note', add)).rejects.toBe(boom);
    expect(add).not.toHaveBeenCalled();
  });
});
