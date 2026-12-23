import { describe, expect, it } from 'vitest';
import { dedupeIntake } from './dedupe';
import { intakeKey } from './keys';

const raws = (list: { raw: string }[]) => list.map((i) => i.raw);
const keyOf = async (raw: string) => (await intakeKey(raw))!.key;

describe('dedupeIntake', () => {
  it('splits a batch into new items and repeats, in the order given', async () => {
    const got = await dedupeIntake(['b note', 'https://example.com/a', 'b note', 'c', 'https://example.com/a']);
    expect(raws(got.items)).toEqual(['b note', 'https://example.com/a', 'c']);
    expect(raws(got.repeats)).toEqual(['b note', 'https://example.com/a']);
  });

  it('keeps the first occurrence\u2019s raw as the item, and each repeat\u2019s own', async () => {
    const got = await dedupeIntake(['  cafe\u0301 ', 'caf\u00e9', 'caf\u00e9\n']);
    expect(raws(got.items)).toEqual(['  cafe\u0301 ']);
    expect(raws(got.repeats)).toEqual(['caf\u00e9', 'caf\u00e9\n']);
  });

  it('counts a key that is already known as a repeat, even the first time', async () => {
    const known = [await keyOf('seen'), await keyOf('https://example.com/a')];
    const got = await dedupeIntake(['seen', 'fresh', ' https://example.com/a'], known);
    expect(raws(got.items)).toEqual(['fresh']);
    expect(raws(got.repeats)).toEqual(['seen', ' https://example.com/a']);
  });

  it('drops empties from both lists', async () => {
    expect(await dedupeIntake(['', '  ', '\n'])).toEqual({ items: [], repeats: [] });
    expect(await dedupeIntake([])).toEqual({ items: [], repeats: [] });
  });

  it('gives each entry the whole key record, flags included', async () => {
    const got = await dedupeIntake(['https://', 'https://']);
    expect(got.items[0]).toEqual(await intakeKey('https://'));
    expect(got.repeats[0]).toMatchObject({ kind: 'note', flags: ['malformed_url'] });
  });

  it('keeps what the keys keep apart', async () => {
    const got = await dedupeIntake(['http://a.example', 'https://a.example', 'Note', 'note']);
    expect(got.items).toHaveLength(4);
  });

  it('does not change the known keys it was given', async () => {
    const known = new Set([await keyOf('seen')]);
    await dedupeIntake(['fresh'], known);
    expect(known.size).toBe(1);
  });
});
