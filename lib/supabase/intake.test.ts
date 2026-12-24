import { describe, expect, it, vi } from 'vitest';
import { useFake } from '@/tests/unit-support/fakeSupabase';

vi.mock('./client', async () => ({ supabase: (await import('@/tests/unit-support/fakeSupabase')).supabaseProxy }));

import { addIntake, listMyIntakeKeys, removeIntake } from './intake';
import { intakeKey } from '@/lib/intake/keys';

const boom = { message: 'nope' };

describe('listMyIntakeKeys', () => {
  it('reads my keys on the project', async () => {
    const f = useFake({ intake_items: { data: [{ key: 'a' }, { key: 'b' }] } });
    await expect(listMyIntakeKeys('p1', 'me')).resolves.toEqual(['a', 'b']);
    expect(f.argsOf('intake_items', 'eq')).toEqual([['project_id', 'p1'], ['user_id', 'me']]);
  });

  it('throws when the read fails', async () => {
    useFake({ intake_items: { error: boom } });
    await expect(listMyIntakeKeys('p1', 'me')).rejects.toBe(boom);
  });
});

describe('addIntake', () => {
  it('stores the new ones once and reports the repeats', async () => {
    const known = (await intakeKey('https://a.example/x'))!;
    const f = useFake({ intake_items: { data: [{ key: known.key }] } });
    const r = await addIntake('p1', 'me', ['https://a.example/x', 'a note', 'a note', '  ']);
    expect(r.added.map((e) => e.raw)).toEqual(['a note']);
    expect(r.repeats.map((e) => e.raw)).toEqual(['https://a.example/x', 'a note']);
    const inserted = f.argsOf('intake_items', 'insert');
    expect(inserted).toHaveLength(1);
    expect(inserted[0][0]).toEqual([expect.objectContaining({ project_id: 'p1', user_id: 'me', raw: 'a note', flags: [] })]);
  });

  it('an all-repeat batch writes nothing', async () => {
    const known = (await intakeKey('a note'))!;
    const f = useFake({ intake_items: { data: [{ key: known.key }] } });
    const r = await addIntake('p1', 'me', ['a note']);
    expect(r.added).toEqual([]);
    expect(f.argsOf('intake_items', 'insert')).toHaveLength(0);
  });

  it('throws when the write fails', async () => {
    useFake({ intake_items: { error: boom } });
    await expect(addIntake('p1', 'me', ['x'])).rejects.toBe(boom);
  });
});

describe('removeIntake', () => {
  it('deletes only my row for that key', async () => {
    const f = useFake({ intake_items: { data: null } });
    await removeIntake('p1', 'me', 'k');
    expect(f.argsOf('intake_items', 'eq')).toEqual([['project_id', 'p1'], ['user_id', 'me'], ['key', 'k']]);
  });
});
