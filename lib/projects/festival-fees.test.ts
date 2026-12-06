import { describe, it, expect } from 'vitest';
import { festivalFees, submissionUrl } from './festival-fees';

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
