import { describe, expect, it } from 'vitest';
import { creditRollText, creditSections, lookGaps, lookSummary, proposeCredits, type Row } from './finish-tools';

const row = (id: string, label: string, fields: Row['fields'], sort_order = 0): Row => ({ id, label, fields, sort_order });

describe('looks', () => {
  it('counts approvals and names what a look lacks', () => {
    expect(lookSummary([])).toBe('No looks yet');
    expect(lookSummary([row('1', 'Warm', { status: 'Approved' }), row('2', 'Cold', { status: 'Graded' })])).toBe('1 of 2 approved');
    expect(lookGaps(row('1', 'Warm', {}))).toEqual(['which scenes it covers', 'its status']);
    expect(lookGaps(row('1', 'Warm', { scenes: '1-4', status: 'Planned' }))).toEqual([]);
  });
});

describe('the credit roll', () => {
  const credits = [
    row('a', 'Sam Lee', { role: 'Director', section: 'Crew' }, 1),
    row('b', 'Jo Park', { section: 'Cast', role: 'Mara' }),
    row('c', 'Ann Wu', { role: 'Editor' }, 0),
    row('d', 'Thanks to Everyone', { section: 'Thanks' }),
  ];
  it('orders sections, puts an unsectioned credit in Crew, and skips empty sections', () => {
    expect(creditSections(credits).map((s) => s.section)).toEqual(['Cast', 'Crew', 'Thanks']);
    expect(creditSections(credits)[1].credits.map((c) => c.label)).toEqual(['Ann Wu', 'Sam Lee']);
  });
  it('writes the roll as text', () => {
    expect(creditRollText(credits)).toBe('CAST\nMara — Jo Park\n\nCREW\nEditor — Ann Wu\nDirector — Sam Lee\n\nTHANKS\nThanks to Everyone');
    expect(creditRollText([])).toBe('');
  });
  it('offers only people without a credit, once each', () => {
    const got = proposeCredits([{ name: 'Sam Lee', role: 'Director' }, { name: 'New Person', role: 'Colorist' }, { name: 'new person', role: 'Crew' }, { name: 'Bo', role: 'Crew' }], credits);
    expect(got).toEqual([{ label: 'New Person', fields: { role: 'Colorist', section: 'Crew' } }, { label: 'Bo', fields: { role: '', section: 'Crew' } }]);
  });
});
