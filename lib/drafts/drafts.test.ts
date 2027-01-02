import { describe, expect, it } from 'vitest';
import { countWords, expiryWords, groupDrafts, stateWords } from './groups';
import { editableColumns, fieldKind, fromInput } from './fields';
import type { DraftItem } from './api';

const d = (over: Partial<DraftItem>): DraftItem => ({
  id: 'x', owner_id: 'me', agent_id: null, name: 'n', tools: ['things'], state: 'open', shared: false, expires_at: '2027-01-08T12:00:00Z',
  submitted_at: null, updated_at: '2027-01-01T00:00:00Z', counts: { staged: 0, conflict: 0, applied: 0 }, ...over,
});

describe('the Drafts page’s groups and words', () => {
  it('groups yours, your agents’ and others’ shared drafts, live ones only', () => {
    const g = groupDrafts([d({ id: 'a' }), d({ id: 'b', agent_id: 'ag' }), d({ id: 'c', owner_id: 'jo', shared: true }),
      d({ id: 'e', owner_id: 'jo' }), d({ id: 'f', state: 'merged' })], 'me');
    expect([g.mine, g.agents, g.shared].map((l) => l.map((x) => x.id))).toEqual([['a'], ['b'], ['c']]);
    expect(g.firstRun).toBe(false);
    expect(groupDrafts([d({ agent_id: 'ag' })], 'me').firstRun).toBe(true);
    expect(groupDrafts([d({ name: 'quick' })], 'me').firstRun).toBe(true);
  });
  it('words states, counts and the expiry', () => {
    expect([stateWords(d({})), stateWords(d({ shared: true })), stateWords(d({ state: 'in_review' })), stateWords(d({ state: 'rejected' }))])
      .toEqual(['Private', 'Shared', 'Waiting for review', 'Turned down']);
    expect(countWords({ staged: 3, conflict: 1, applied: 0 })).toBe('4 changes, 1 needs attention');
    expect(countWords({ staged: 1, conflict: 0, applied: 0 })).toBe('1 change');
    expect(expiryWords('2027-01-08T12:00:00Z', 'en-GB')).toBe('Kept until 8 Jan unless you change it');
  });
});

describe('field editors', () => {
  it('picks an editor per column', () => {
    expect([fieldKind({ name: 'status', allowed: ['a'] }), fieldKind({ name: 'shoot_date', allowed: null }), fieldKind({ name: 'x', allowed: null }),
      fieldKind({ name: 'board_id', allowed: null }), fieldKind({ name: 'note', allowed: null }), fieldKind({ name: 'title', allowed: null })])
      .toEqual(['choice', 'date', 'number', 'id', 'long', 'text']);
  });
  it('offers insertable columns on an add and updatable ones on a change', () => {
    const t = { columns: [{ name: 'kind', label: null, insertable: true, updatable: false, allowed: null }, { name: 'label', label: null, insertable: true, updatable: true, allowed: null }] };
    expect(editableColumns(t, 'insert').map((c) => c.name)).toEqual(['kind', 'label']);
    expect(editableColumns(t, 'update').map((c) => c.name)).toEqual(['label']);
  });
  it('reads numbers as numbers and empty text as nothing', () => {
    expect([fromInput('number', '12'), fromInput('text', ' '), fromInput('text', 'Hi')]).toEqual([12, null, 'Hi']);
  });
});
