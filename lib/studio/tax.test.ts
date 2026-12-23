import { describe, it, expect } from 'vitest';
import { creditBase, creditForLines, creditOn, estimatedTax, type TaxProfileLike } from './tax';

const gst: TaxProfileLike = { name: 'GST (Alberta)', kind: 'tax', basis: 'all_lines', percent: 5 };
const albertaCredit: TaxProfileLike = { name: 'Alberta film & TV tax credit', kind: 'credit', basis: 'labour', percent: 22 };
const line = (amount: number, kind = 'line', fringe_amount = 0) => ({ kind, amount, fringe_amount });

describe('tax on spend', () => {
  it('estimates the tax on every line, rounding per line as the fringe engine does', () => {
    // 5% of 100 = 5; 5% of 33.33 = 1.6665 -> 1.67 per line, so two such lines give 3.34, not a rounded 3.33 total.
    expect(estimatedTax([line(100)], gst)).toBe(5);
    expect(estimatedTax([line(33.33), line(33.33)], gst)).toBe(3.34);
  });

  it('counts a line at its full cost, fringe included', () => {
    expect(estimatedTax([line(1000, 'line', 215)], gst)).toBe(60.75);
  });

  it('tax off: no lines, or a credit profile, adds nothing', () => {
    expect(estimatedTax([], gst)).toBe(0);
    expect(estimatedTax([line(1000)], albertaCredit)).toBe(0);
  });
});

describe('credits back', () => {
  it('pays the percent of the eligible labour, to the cent', () => {
    expect(creditOn(10000, 22)).toBe(2200);
    expect(creditOn(1234.56, 22)).toBe(271.6);
    expect(creditForLines([line(6000, 'labour'), line(4000, 'labour')], albertaCredit)).toBe(2200);
  });

  it("counts only the profile's basis: a labour credit ignores rentals and per diems", () => {
    const lines = [line(6000, 'labour'), line(9000), line(500, 'per_diem')];
    expect(creditBase(lines, albertaCredit)).toBe(6000);
    expect(creditForLines(lines, albertaCredit)).toBe(1320);
  });

  it('a labour line counts at its full cost, fringe included', () => {
    expect(creditForLines([line(1000, 'labour', 215)], albertaCredit)).toBe(267.3);
  });

  it('zero eligible labour earns zero credit, and a tax profile earns none', () => {
    expect(creditForLines([line(9000)], albertaCredit)).toBe(0);
    expect(creditForLines([], albertaCredit)).toBe(0);
    expect(creditForLines([line(6000, 'labour')], gst)).toBe(0);
  });
});
