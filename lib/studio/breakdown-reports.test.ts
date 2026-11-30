import { describe, expect, it } from 'vitest';
import { assertReportRead, elementReportDoc, locationReportDoc, type ReportScene } from './breakdown-reports';
import { printHtml } from '@/lib/print/kit';
import { docToCsv, hasTable } from '@/lib/print/csv';

const scene = (number: number, place: string, over: Partial<ReportScene> = {}): ReportScene =>
  ({ number, heading: `EXT. ${place}`, place, kind: 'EXT · DAY', eighths: 8, day: 1, cast: ['MAYA'], ...over });

describe('the element report', () => {
  it('groups by category in the order given, with each scene and day once', () => {
    const doc = elementReportDoc({ project: 'P', generated: 'd', elements: [
      { category: 'Props', name: 'Umbrella', status: 'Needed', scenes: [4, 2, 4], days: [2, 1, 2], cost: '$10' },
      { category: 'Wardrobe', name: 'Coat', status: 'Ready', scenes: [], days: [], cost: '' },
    ] });
    const html = printHtml(doc);
    expect(html.indexOf('Props (1)')).toBeLessThan(html.indexOf('Wardrobe (1)'));
    expect(html).toContain('2, 4');
    expect(html).toContain('Not in this script');
    expect(hasTable(doc)).toBe(true);
  });
  it('says why it is empty', () => {
    expect(printHtml(elementReportDoc({ project: 'P', generated: 'd', elements: [] }))).toContain('Nothing is broken down yet.');
    expect(printHtml(elementReportDoc({ project: 'P', generated: 'd', elements: [], showing: 'Ready only' }))).toContain('No element matches');
  });
});

describe('the location report', () => {
  it('puts every scene under its set, busiest first, unnamed last, with the record’s address', () => {
    const doc = locationReportDoc({ project: 'P', generated: 'd',
      scenes: [scene(1, ''), scene(2, 'Dock', { cast: ['LEO'] }), scene(3, 'Pier', { eighths: 16, day: 3 }), scene(4, 'pier ')],
      records: [{ name: 'PIER', address: '1 Quay Road', status: 'Confirmed' }] });
    const html = printHtml(doc);
    expect(doc.blocks.map((b) => (b.type === 'section' ? b.title : ''))).toEqual(['PIER', 'DOCK', 'No place named']);
    expect(html).toContain('1 Quay Road');
    expect(html).toContain('1, 3');
    expect(doc.meta).toContainEqual(['Places', 2]);
  });
});

describe('a report made before its lists are read', () => {
  it('is refused while loading or after a failure, and allowed once everything is read', () => {
    expect(() => assertReportRead([['the scenes', 'ready'], ['the records', 'loading']])).toThrow('Still loading the records');
    expect(() => assertReportRead([['the scenes', 'error'], ['the records', 'loading']])).toThrow('Could not load the scenes');
    expect(() => assertReportRead([['the scenes', 'ready']])).not.toThrow();
  });
});

describe('the location report as a CSV', () => {
  it('has each set’s address, status and cast in its rows, not only on the printed page', () => {
    const csv = docToCsv(locationReportDoc({ project: 'P', generated: 'd', scenes: [scene(3, 'Pier', { cast: ['MAYA', 'LEO'] })], records: [{ name: 'PIER', address: '1 Quay Road', status: 'Confirmed' }] }));
    const row = csv.split(/\r?\n/).find((l) => l.includes('EXT. Pier'))!;
    for (const v of ['1 Quay Road', 'Confirmed', 'MAYA, LEO']) expect(row).toContain(v);
  });
});
