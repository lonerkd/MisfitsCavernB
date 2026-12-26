import { describe, it, expect } from 'vitest';
import { transportDoc } from './transport-print';
import { printHtml } from '@/lib/print/kit';

const base = { project: 'The Pier', generated: 'd' };

describe('the printed transport sheet', () => {
  it('numbers the stops of each day, and flags a company move and a missing address', () => {
    const html = printHtml(transportDoc({ ...base, days: [
      { day: 1, date: '2026-03-02', stops: [{ name: 'HARBOR', address: '1 Dock Rd', contact: 'Ana 555' }, { name: 'ROOF', address: null, contact: null }] },
      { day: 2, date: '2026-03-03', stops: [] },
    ] }));
    for (const s of ['1 Dock Rd', 'Ana 555', 'Company moves on day 1', 'No address on file for ROOF.', 'No scenes scheduled', '<dt>Days with a company move</dt><dd>1</dd>']) expect(html).toContain(s);
  });
  it('has no move or address notes when none apply, and says so when there are no days', () => {
    const html = printHtml(transportDoc({ ...base, days: [{ day: 1, date: null, stops: [{ name: 'HARBOR', address: '1 Dock Rd', contact: null }] }] }));
    expect(html).not.toContain('Company moves');
    expect(html).not.toContain('No address on file');
    expect(printHtml(transportDoc({ ...base, days: [] }))).toContain('No dated shoot days yet.');
  });
});
