import { describe, expect, it } from 'vitest';
import { exitCode, greenNights, isFullRun, openSevereFindings, judge } from './reveal-gate.mjs';

const full = [{ name: 'e2e-local (1)', conclusion: 'success' }, { name: 'smoke', conclusion: 'skipped' }];
const smoke = [{ name: 'smoke', conclusion: 'success' }, { name: 'e2e-local', conclusion: 'skipped' }];
const run = (day, conclusion, jobs = full, time = '04:00') => ({ created_at: `2026-12-${day}T${time}:00Z`, conclusion, jobs });
const nights = (...days) => days.map((d) => run(d, 'success'));

describe('the full tier is not the smoke tier', () => {
  it('asks a person only for the throwaway accounts on line 6: the ticker floor and 3.46 are done', () => {
    const line = judge(green)[5];
    expect(line.status).toBe('MANUAL');
    expect(line.evidence).toContain('throwaway QA accounts');
    expect(line.evidence).not.toMatch(/3\.46 findings.*need/);
  });

  it('tells them apart by the jobs that ran', () => {
    expect(isFullRun(full)).toBe(true);
    expect(isFullRun(smoke)).toBe(false);
  });

  it('does not let a later green smoke run cover a red night', () => {
    const runs = [run('23', 'success', smoke, '16:00'), run('23', 'failure'), ...nights('22', '21')];
    expect(greenNights(runs, '2026-12-23')).toBe(0);
  });
});

describe('greenNights', () => {
  it('counts consecutive green nights, newest first', () => {
    expect(greenNights(nights('23', '22', '21', '20', '19', '18', '17'), '2026-12-23')).toBe(7);
  });

  it('allows that tonight has not run yet', () => {
    expect(greenNights(nights('22', '21'), '2026-12-23')).toBe(2);
  });

  it('breaks on a missing night', () => {
    expect(greenNights(nights('23', '22', '20'), '2026-12-23')).toBe(2);
  });

  it('counts nothing when the newest night is stale', () => {
    expect(greenNights(nights('20', '19'), '2026-12-23')).toBe(0);
  });

  it('judges a night by its newest full run', () => {
    const runs = [run('23', 'success', full, '09:00'), run('23', 'failure', full, '04:00')];
    expect(greenNights(runs, '2026-12-23')).toBe(1);
  });
});

describe('openSevereFindings', () => {
  it('counts unchecked P0 and P1 boxes only', () => {
    const body = '- [ ] **P0** a\n- [ ] **P1** b\n- [x] **P1** done\n- [ ] **P2** c';
    expect(openSevereFindings(body)).toBe(2);
  });
});

const green = {
  today: '2026-12-23',
  head: 'abcdef1234',
  nightly: nights('23', '22', '21', '20', '19', '18', '17'),
  ci: 'success',
  deploy: 'success',
  drift: 'success',
  severe: 0,
};
const status = (facts, n) => judge(facts).find((l) => l.n === n).status;

describe('judge', () => {
  it('has the eight lines of the gate', () => {
    expect(judge(green).map((l) => l.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('passes the tests line on seven green nights and green CI', () => {
    expect(status(green, 1)).toBe('PASS');
  });

  it('fails the tests line on a short streak or red CI', () => {
    expect(status({ ...green, nightly: nights('23') }, 1)).toBe('FAIL');
    expect(status({ ...green, ci: 'failure' }, 1)).toBe('FAIL');
  });

  it('never passes a line it could not read', () => {
    const blind = { today: '2026-12-23', head: null, nightly: null, ci: null, deploy: null, drift: null, severe: null };
    for (const n of [1, 3, 4]) expect(status(blind, n)).toBe('UNKNOWN');
  });

  it('still fails a line when one fact is red and another unread', () => {
    expect(status({ ...green, nightly: null, ci: 'failure' }, 1)).toBe('FAIL');
    expect(status({ ...green, deploy: null, drift: 'failure' }, 4)).toBe('FAIL');
  });

  it('fails security on an open finding, and otherwise leaves it to a person', () => {
    expect(status({ ...green, severe: 2 }, 3)).toBe('FAIL');
    expect(status(green, 3)).toBe('MANUAL');
  });

  it('exits non-zero while any line is not proven', () => {
    expect(exitCode(judge(green))).toBe(1);
    expect(exitCode([{ status: 'PASS' }])).toBe(0);
  });
});
