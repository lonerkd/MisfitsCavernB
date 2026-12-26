import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { describeFailure, NOT_MIGRATED_MESSAGE, withNextStep } from './api';

describe('describeFailure', () => {
  it('says a database update is missing when the table or column is not there', () => {
    expect(describeFailure({ code: '42P01', message: 'relation "scene_states" does not exist' }, 'Could not load continuity')).toBe(NOT_MIGRATED_MESSAGE);
    expect(describeFailure({ code: '42703', message: 'column scenes.story_day does not exist' }, 'x')).toBe(NOT_MIGRATED_MESSAGE);
    expect(describeFailure({ code: 'PGRST205', message: "Could not find the table 'public.reading_corrections' in the schema cache" }, 'x')).toBe(NOT_MIGRATED_MESSAGE);
    expect(describeFailure({ message: 'Could not find a column in the schema cache' }, 'x')).toBe(NOT_MIGRATED_MESSAGE);
  });

  it('keeps the existing messages for everything else', () => {
    expect(describeFailure({ code: '23505', message: 'duplicate key value violates unique constraint' }, 'x')).toBe('That already exists.');
    expect(describeFailure({ message: 'syntax error at or near' }, 'Could not save')).toBe('Could not save. Try again.');
    expect(describeFailure({ message: 'Only the owner can do that' }, 'x')).toBe('Only the owner can do that');
    expect(describeFailure(null, 'Could not save')).toBe('Could not save. Try again.');
  });
  it('a fallback that stops at "Could not …" gains the next step; one that names a step keeps it (3.89)', () => {
    expect(withNextStep('Could not load the library')).toBe('Could not load the library. Try again.');
    expect(withNextStep('Could not save the look.')).toBe('Could not save the look. Try again.');
    expect(withNextStep('Could not open it. Check your connection.')).toBe('Could not open it. Check your connection.');
    expect(withNextStep('Could not cast the role. Try again.')).toBe('Could not cast the role. Try again.');
  });
});

describe('a refused insert names the missing permission', () => {
  const refusal = (table: string) => ({ code: '42501', message: `new row violates row-level security policy for table "${table}"` });
  const catalogue = readFileSync('supabase/migrations/20261113000200_capabilities.sql', 'utf8');

  it.each([
    ['budget_items', 'budget.write'], ['expenses', 'budget.write'], ['vendors', 'budget.write'], ['project_documents', 'paperwork.write'],
    ['character_castings', 'casting.decide'], ['casting_candidates', 'casting.decide'], ['casting_candidate_photos', 'casting.decide'], ['casting_candidate_tapes', 'casting.decide'], ['casting_tape_requests', 'casting.decide'], ['casting_tape_submissions', 'casting.decide'],
    ['casting_audition_days', 'casting.decide'], ['casting_audition_slots', 'casting.decide'],
  ])('%s, by the catalogue’s name for %s', (table, key) => {
    // The catalogue row reads ('budget.write',     'Edit the budget', ...
    const label = catalogue.split(`('${key}',`)[1]?.split("'")[1];
    expect(label).toBeTruthy();
    expect(describeFailure(refusal(table), 'x')).toContain(`It needs “${label}”`);
  });

  it('names none where the table is not decided by one permission', () => {
    for (const table of ['production_records', 'constructor']) {
      expect(describeFailure(refusal(table), 'x')).toBe('You don’t have permission to do that.');
    }
  });
});

describe('the data layers never stop at a bare "Could not …"', () => {
  it('every thrown fallback in the breakdown and studio api goes through withNextStep or fail()', async () => {
    const { readFileSync } = await import('node:fs');
    for (const f of ['../breakdown/api.ts', './api.ts']) {
      const src = readFileSync(new URL(f, import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l));
      const bare = src.filter((l) => /(new Error\(|\|\| )'Could not/.test(l));
      expect(bare, f).toEqual([]);
    }
  });
});
