import { describe, expect, it, vi } from 'vitest';
import { useFake } from '@/tests/unit-support/fakeSupabase';

vi.mock('./client', async () => ({ supabase: (await import('@/tests/unit-support/fakeSupabase')).supabaseProxy }));

import { addIntake, listMyIntakeKeys, removeIntake } from './intake';
import { intakeKey } from '@/lib/intake/keys';

const boom = { message: 'nope' };
const taken = { message: 'duplicate key', code: '23505' };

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

  it('names the source only when the caller gives one, so the column default decides otherwise', async () => {
    const f = useFake({ intake_items: { data: [] } });
    await addIntake('p1', 'me', ['first']);
    await addIntake('p1', 'me', ['second'], 'capture');
    const [plain, labelled] = f.argsOf('intake_items', 'insert').map((a) => (a[0] as Record<string, unknown>[])[0]);
    expect(plain).not.toHaveProperty('source');
    expect(labelled).toMatchObject({ raw: 'second', source: 'capture' });
  });

  it('an all-repeat batch writes nothing', async () => {
    const known = (await intakeKey('a note'))!;
    const f = useFake({ intake_items: { data: [{ key: known.key }] } });
    const r = await addIntake('p1', 'me', ['a note']);
    expect(r.added).toEqual([]);
    expect(f.argsOf('intake_items', 'insert')).toHaveLength(0);
  });

  it('throws when the write fails (the read succeeds first)', async () => {
    useFake({ intake_items: [{ data: [] }, { error: boom }] });
    await expect(addIntake('p1', 'me', ['x'])).rejects.toBe(boom);
  });

  it('a too-long entry is reported, not stored, and does not stop the rest', async () => {
    const f = useFake({ intake_items: [{ data: [] }, { data: null }] });
    const r = await addIntake('p1', 'me', ['x'.repeat(20001), 'ok']);
    expect(r.tooLong.map((e) => e.raw.length)).toEqual([20001]);
    expect(r.added.map((e) => e.raw)).toEqual(['ok']);
    expect(f.argsOf('intake_items', 'insert')[0][0]).toHaveLength(1);
  });

  it('counts code points, so 20000 astral characters still fit', async () => {
    useFake({ intake_items: [{ data: [] }, { data: null }] });
    const r = await addIntake('p1', 'me', ['😀'.repeat(20000)]);
    expect(r.tooLong).toEqual([]);
    expect(r.added).toHaveLength(1);
  });

  it('after a 23505 on the batch, keeps the new ones one by one and counts the taken one as a repeat', async () => {
    useFake({ intake_items: [{ data: [] }, { error: taken }, { data: null }, { error: taken }] });
    const r = await addIntake('p1', 'me', ['a', 'b']);
    expect(r.added.map((e) => e.raw)).toEqual(['a']);
    expect(r.repeats.map((e) => e.raw)).toEqual(['b']);
  });

  it('after a 23505 on the batch, any other error still throws', async () => {
    useFake({ intake_items: [{ data: [] }, { error: taken }, { error: boom }] });
    await expect(addIntake('p1', 'me', ['a', 'b'])).rejects.toBe(boom);
  });
});

describe('removeIntake', () => {
  it('deletes only my row for that key', async () => {
    const f = useFake({ intake_items: { data: null } });
    await removeIntake('p1', 'me', 'k');
    expect(f.argsOf('intake_items', 'eq')).toEqual([['project_id', 'p1'], ['user_id', 'me'], ['key', 'k']]);
  });
});
