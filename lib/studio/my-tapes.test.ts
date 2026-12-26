import { describe, expect, it } from 'vitest';
import { canWithdraw, myTapeRows, tapeStatusWords } from './my-tapes';

describe('a performer’s tapes', () => {
  it('says each status in words and never reads an unknown value as a decision', () => {
    expect(tapeStatusWords('new')).toBe('Sent');
    expect(tapeStatusWords('accepted')).toBe('On their shortlist');
    expect(tapeStatusWords('dismissed')).toBe('Not this time');
    expect(tapeStatusWords('something else')).toBe('Sent');
  });

  it('can withdraw only a tape the team has not decided on', () => {
    expect(canWithdraw({ status: 'new' })).toBe(true);
    expect(canWithdraw({ status: 'accepted' })).toBe(false);
    expect(canWithdraw({ status: 'dismissed' })).toBe(false);
  });

  it('lists newest first, caps at 20 and names an unreadable project "A project"', () => {
    const tapes = Array.from({ length: 22 }, (_, i) => ({
      id: `t${i}`, project_id: i % 2 ? 'p1' : 'p2', character_name: 'MAYA', status: 'new',
      created_at: `2026-12-${String(i + 1).padStart(2, '0')}T10:00:00Z`,
    }));
    const rows = myTapeRows(tapes, new Map([['p1', 'Harbor']]));
    expect(rows).toHaveLength(20);
    expect(rows[0].id).toBe('t21');
    expect(rows.find((r) => r.id === 't21')!.project).toBe('Harbor');
    expect(rows.find((r) => r.id === 't20')!.project).toBe('A project');
  });
});
