import { describe, it, expect } from 'vitest';
import { oneLinerDoc, type OneLinerDay } from './oneliner-print';
import { docToCsv } from '@/lib/print/csv';
import { printHtml } from '@/lib/print/kit';

const days: OneLinerDay[] = [
  { day: 1, date: '2026-12-01', eighths: 11, scenes: [
    { number: '1', heading: 'INT. KITCHEN - NIGHT', kind: 'int-night', cast: ['MARA', 'JONAH'], eighths: 8 },
    { number: '12A', heading: 'EXT. QUAY - DAY', kind: 'ext-day', cast: [], eighths: 3 },
  ] },
  { day: 2, date: null, eighths: 0, scenes: [] },
  { day: 3, date: null, eighths: 4, scenes: [{ number: '2', heading: '=HYPERLINK("x")', kind: 'int-day', cast: ['MARA'], eighths: 4 }] },
];

describe('oneLinerDoc', () => {
  const doc = oneLinerDoc({ project: 'The Pier', days, generated: 'd' });

  it('has a table per day with scenes, closed by the day total, and skips empty days', () => {
    expect(doc.blocks).toHaveLength(2);
    expect(doc.meta).toEqual([['Scenes', 3], ['Days', 2], ['Pages', '1 7/8']]);
    expect(printHtml(doc)).toContain('End of day 1: 2 scenes');
    // A locked script's held number (12A), not the scene's position.
    expect(printHtml(doc)).toContain('12A');
  });

  it('keeps day and date in each CSV row, and never lets a typed heading run as a formula', () => {
    const csv = docToCsv(doc);
    expect(csv).toContain('1,2026-12-01,1,INT. KITCHEN - NIGHT,INT · NIGHT,"MARA, JONAH",1');
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(',,,End of day 3: 1 scene,,,4/8');
  });

  it('says so when nothing is scheduled', () => {
    expect(printHtml(oneLinerDoc({ project: 'P', days: [], generated: 'd' }))).toContain('Nothing is scheduled yet.');
  });
});
