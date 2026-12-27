import { describe, it, expect } from 'vitest';
import { afterShoot } from './after-shoot';

describe('After the shoot, as the /call page feeds it', () => {
  it('asks a performer only for open ADR on a character they play, once the shoot is over', () => {
    const spot = (id: string, character_id: string, status = 'to spot') => ({ id, project_id: 'p', character_id, scene: '4', tc: '00:01', kind: 'ADR', note: '', status });
    const out = afterShoot({
      castings: [{ project_id: 'p', character_id: 'maya' }],
      spots: [spot('a', 'maya'), spot('b', 'ben'), spot('c', 'maya', 'approved')],
      sheets: [{ id: 's', project_id: 'p', shoot_date: '2026-01-01' }],
      today: '2026-02-01',
    });
    expect(out).toHaveLength(1);
    expect(out[0].adr.map((s) => s.id)).toEqual(['a']);
    expect(out[0].clear).toBe(false);
  });
  it('says nothing is asked once everything is approved', () => {
    const out = afterShoot({ castings: [{ project_id: 'p', character_id: 'maya' }], spots: [], sheets: [{ id: 's', project_id: 'p', shoot_date: '2026-01-01' }], today: '2026-02-01' });
    expect(out[0].clear).toBe(true);
  });
});
