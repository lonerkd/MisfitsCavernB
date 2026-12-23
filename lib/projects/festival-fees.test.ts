import { describe, it, expect } from 'vitest';
import { festivalFeeLinePlan, festivalFees, submissionUrl } from './festival-fees';

describe('festivalFees', () => {
  it('splits what is still to pay from what is gone', () => {
    expect(festivalFees([{ fee: 40, status: 'planned' }, { fee: 60, status: 'submitted' }, { fee: 25, status: 'rejected' }, { status: 'planned' }]))
      .toEqual({ total: 125, toPay: 40, paid: 85, counted: 3 });
    expect(festivalFees([])).toEqual({ total: 0, toPay: 0, paid: 0, counted: 0 });
  });
  it('treats a free festival as counted at zero', () => {
    expect(festivalFees([{ fee: 0, status: 'planned' }]).counted).toBe(1);
  });
});

describe('submissionUrl', () => {
  it('accepts web addresses and adds https', () => {
    expect(submissionUrl('filmfreeway.com/Tidewater')).toBe('https://filmfreeway.com/Tidewater');
    expect(submissionUrl(' http://a.example/x ')).toBe('http://a.example/x');
  });
  it('refuses the rest', () => {
    expect(submissionUrl('')).toBeUndefined();
    expect(submissionUrl('javascript:alert(1)')).toBeUndefined();
    expect(submissionUrl('not a link')).toBeUndefined();
  });
});

describe('festivalFeeLinePlan', () => {
  const line = (id: string, amount: number, category = 'Festival fees') => ({ id, category, amount });
  it('makes the line when there is none, updates it when there is one', () => {
    expect(festivalFeeLinePlan([], 120)).toEqual({ create: true, update: [] });
    expect(festivalFeeLinePlan([line('a', 80)], 120)).toEqual({ create: false, update: [{ id: 'a', amount: 120 }] });
    expect(festivalFeeLinePlan([line('a', 120)], 120)).toEqual({ create: false, update: [] });
  });
  it('zeroes duplicates so the fees are never counted twice, and a zero total zeroes the line', () => {
    expect(festivalFeeLinePlan([line('a', 120), line('b', 120), line('c', 5, 'Travel')], 120))
      .toEqual({ create: false, update: [{ id: 'b', amount: 0 }] });
    expect(festivalFeeLinePlan([line('a', 120)], 0)).toEqual({ create: false, update: [{ id: 'a', amount: 0 }] });
  });
});
