import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TRACKED_TABLES, columnWord, kindWord } from './columns';

describe('plain words for the log', () => {
  it('every table the migration tracks has a word, and no other', () => {
    const sql = readFileSync('supabase/migrations/20261226120000_project_events.sql', 'utf8');
    const list = /foreach t in array array\[([^\]]+)\]/.exec(sql)![1];
    const tracked = [...list.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
    expect([...TRACKED_TABLES].sort()).toEqual(tracked);
  });

  it('names a row by its kind', () => {
    expect(kindWord('scenes')).toBe('scene');
    expect(kindWord('media')).toBe('file');
  });

  it('turns columns into plain words, never a raw name with underscores', () => {
    expect(columnWord('scenes', 'heading')).toBe('heading');
    expect(columnWord('scenes', 'scene_number')).toBe('number');
    expect(columnWord('project_items', 'fields')).toBe('details');
    expect(columnWord('shoot_days', 'call_time')).toBe('call time');
    expect(columnWord('scenes', 'location_id')).toBe('location');
  });
});
