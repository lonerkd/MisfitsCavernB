import { describe, expect, it, vi } from 'vitest';

vi.mock('./client', () => ({ supabase: {} }));
import { contractLineRow } from './contractLines';

describe('contractLineRow', () => {
  it('trims the words, rounds the amount to cents and keeps a chart account', () => {
    expect(contractLineRow({ description: '  Camera operator ', amount: 10.005, budgetItemId: 'b1', accountNumber: 1100 }))
      .toEqual({ description: 'Camera operator', amount: 10.01, budget_item_id: 'b1', account_number: 1100 });
    expect(contractLineRow({ description: 'Fee', amount: 0 })).toEqual({ description: 'Fee', amount: 0, budget_item_id: null, account_number: null });
  });
  it('says what is wrong before the database does', () => {
    expect(() => contractLineRow({ description: '  ', amount: 1 })).toThrow('Say what the line pays for');
    expect(() => contractLineRow({ description: 'Fee', amount: -1 })).toThrow('zero or more');
    expect(() => contractLineRow({ description: 'Fee', amount: Number.NaN })).toThrow('zero or more');
    expect(() => contractLineRow({ description: 'Fee', amount: 1, accountNumber: 4242 })).toThrow('Account 4242 is not on the chart');
  });
});
