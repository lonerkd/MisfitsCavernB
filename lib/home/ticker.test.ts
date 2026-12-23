import { describe, it, expect } from 'vitest';
import { tickerItems, MIN_PEOPLE_TOTAL, OPEN_JOBS_ASKED, showPeopleTotal } from './ticker';

describe('tickerItems', () => {
  it('says nothing when nothing is real', () => {
    expect(tickerItems(null, [], [])).toEqual([]);
    expect(tickerItems({ users: 0, scripts: 0, projects: 0, jobs: 0, media: 0 }, [], [])).toEqual([]);
  });

  it('interleaves news with totals', () => {
    const items = tickerItems(
      { users: 1203, scripts: 1, projects: 0, jobs: 2, media: 9 },
      [{ title: 'Night Shift', role: 'Gaffer', location: 'Leeds' }, { title: 'Editor', role: 'Editor' }],
      [{ title: 'Salt', year: 2026, category: 'Short Film', role: 'Director' }],
    );
    expect(items).toEqual([
      'Hiring · Gaffer — Night Shift · Leeds', '1,203 creatives',
      'Hiring · Editor', '1 script in progress',
      'New work · Salt (2026) · Short Film', '2 open roles',
    ]);
  });
});

describe('open roles', () => {
  const stats = { users: 0, scripts: 0, projects: 0, jobs: 2, media: 0 };
  it('says no open roles when no job is open, even if the platform total counts closed ones', () => {
    expect(tickerItems(stats, [], []).some((l) => l.includes('open role'))).toBe(false);
  });
  it('counts the open jobs it was given when there are fewer than it asked for', () => {
    expect(tickerItems({ ...stats, jobs: 9 }, [{ title: 'Gaffer', role: null }], [])).toContain('1 open role');
  });
  it('takes the platform total at the cap', () => {
    const four = Array.from({ length: OPEN_JOBS_ASKED }, (_, i) => ({ title: `Job ${i}`, role: null }));
    expect(tickerItems({ ...stats, jobs: 12 }, four, [])).toContain('12 open roles');
  });
});

describe("people total floor", () => {
  it("leaves the people line out below MIN_PEOPLE_TOTAL", () => {
    const lines = (users: number) => tickerItems({ users, scripts: 3, projects: 0, jobs: 0, media: 0 }, [], []);
    expect(lines(2).some((l) => l.includes("creative"))).toBe(false);
    expect(lines(MIN_PEOPLE_TOTAL - 1).some((l) => l.includes("creative"))).toBe(false);
    expect(lines(MIN_PEOPLE_TOTAL).some((l) => l.includes("creatives"))).toBe(true);
    expect(showPeopleTotal(2)).toBe(false);
    expect(showPeopleTotal(MIN_PEOPLE_TOTAL)).toBe(true);
  });
});
