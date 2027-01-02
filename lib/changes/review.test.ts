import { describe, expect, it } from 'vitest';
import { changeSentence, conflictFields, conflictWhy, countLine, fieldMoves, madeBy, reviewGroups, shown, type ReviewSandbox } from './review';

const sb = (over: Partial<ReviewSandbox>): ReviewSandbox => ({
  id: 's', owner_id: 'jordan', agent_id: null, name: 'Draft', state: 'in_review', shared: false,
  submitted_at: '2027-01-01T10:00:00Z', updated_at: '2027-01-01T10:00:00Z', counts: { staged: 1, conflict: 0, applied: 0 }, ...over,
});

describe('the review section’s words', () => {
  it('puts submitted sandboxes under waiting, newest first, and only other people’s shared drafts under drafts', () => {
    const g = reviewGroups([
      sb({ id: 'old', submitted_at: '2027-01-01T08:00:00Z' }), sb({ id: 'new' }),
      sb({ id: 'draft', state: 'open', shared: true }), sb({ id: 'mine', state: 'open', shared: true, owner_id: 'sam' }),
      sb({ id: 'private', state: 'open', shared: false }), sb({ id: 'done', state: 'merged' }),
    ], 'sam');
    expect(g.waiting.map((s) => s.id)).toEqual(['new', 'old']);
    expect(g.drafts.map((s) => s.id)).toEqual(['draft']);
  });

  it('names an agent’s work for the person it works for', () => {
    const people = new Map([['jordan', 'Jordan']]);
    const agents = new Map([['a1', 'Notes bot']]);
    expect(madeBy(sb({ agent_id: 'a1' }), people, agents)).toBe('Notes bot, for Jordan');
    expect(madeBy(sb({}), people, agents)).toBe('Jordan');
    expect(madeBy(sb({ owner_id: 'x', agent_id: 'gone' }), people, agents)).toBe('An agent, for Someone');
  });

  it('counts the changes and the ones that need attention', () => {
    expect(countLine({ staged: 3, conflict: 0, applied: 0 })).toBe('3 changes');
    expect(countLine({ staged: 1, conflict: 0, applied: 0 })).toBe('1 change');
    expect(countLine({ staged: 2, conflict: 1, applied: 0 })).toBe('3 changes, 1 needs attention');
  });

  it('says each change as a sentence, never as a table name', () => {
    expect(changeSentence({ table: 'project_items', op: 'insert', patch: { kind: 'idea', label: 'Opening scene' } })).toBe('Add an item: Opening scene');
    expect(changeSentence({ table: 'links', op: 'insert', patch: {} })).toBe('Add a link');
    expect(changeSentence({ table: 'links', op: 'delete', patch: {} })).toBe('Remove a link');
    expect(changeSentence({ table: 'project_items', op: 'update', patch: { label: 'x' }, base: { label: 'Cold open' } })).toBe('Change the label of “Cold open”');
    expect(changeSentence({ table: 'project_items', op: 'update', patch: { label: 'x', fields: {} } })).toBe('Change the label and details of an item');
  });

  it('shows an update’s before and after, and only field names for a row-scoped table', () => {
    const c = { table: 'project_items', op: 'update', patch: { label: 'New' }, base: { label: 'Old' } };
    expect(fieldMoves(c)).toEqual([{ field: 'label', before: 'Old', after: 'New', hidden: false }]);
    expect(fieldMoves(c, true)).toEqual([{ field: 'label', before: null, after: null, hidden: true }]);
    expect(fieldMoves({ ...c, op: 'insert' })).toEqual([]);
  });

  it('reads a stored conflict as three values a field, and says why one with no field failed', () => {
    const conflict = { kind: 'changed', columns: [{ name: 'label', base: 'Before', current: 'Moved', yours: 'Mine' }] };
    expect(conflictFields({ table: 'project_items', conflict })).toEqual([{ field: 'label', base: 'Before', now: 'Moved', yours: 'Mine' }]);
    expect(conflictFields({ table: 'project_items', conflict: null })).toEqual([]);
    expect(conflictWhy({ conflict: { kind: 'gone', columns: [] } })).toMatch(/removed/);
    expect(conflictWhy({ conflict })).toBeNull();
  });

  it('cuts a long value and shows a non-text one compactly', () => {
    expect(shown('x'.repeat(200))).toHaveLength(120);
    expect(shown({ a: 1 })).toBe('{"a":1}');
    expect(shown(null)).toBeNull();
  });
});
