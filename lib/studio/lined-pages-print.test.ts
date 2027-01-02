import { describe, expect, it } from 'vitest';
import { printHtml } from '@/lib/print/kit';
import { linedPagesDoc } from './lined-pages-print';
import { barAt, linedPages } from './lined-pages';

const lines = [
  ...Array.from({ length: 40 }, (_, i) => ({ type: 'action', text: `Action ${i + 1}.` })),
  { type: 'character', text: 'MAYA' },
  { type: 'dialogue', text: 'x'.repeat(35 * 8) },
  { type: 'dialogue', text: 'And then the last line.' },
];
const crossing = { id: 'T', take: '3', circle: true, scene_ids: ['s'], shot_id: 'sh', from_line: 38, to_line: lines.length };
const offCamera = { id: 'U', take: '4', circle: false, scene_ids: ['s'], from_line: 1, to_line: 2, off_camera: true };
const unlined = { id: 'V', take: '5', circle: false, scene_ids: ['s'] };
const base = { project: 'The Pier', scene: '12A · INT. KITCHEN - NIGHT', lines, generated: '1 Jan 2027' };

describe('the printed lined script', () => {
  it('prints one table per script page, with a page break between them, as the Pages layout lays them', () => {
    const doc = linedPagesDoc({ ...base, takes: [crossing] });
    const { pages } = linedPages(lines, [crossing]);
    const tables = doc.blocks.filter((b) => b.type === 'table');
    expect(tables.length).toBe(pages.length);
    expect(pages.length).toBe(2);
    expect(doc.blocks.filter((b) => b.type === 'pageBreak').length).toBe(pages.length - 1);
    const html = printHtml(doc);
    expect(html).toContain('Page 1 of 2');
    expect(html).toContain('Page 2 of 2');
    expect(html).toContain('Scene 12A · INT. KITCHEN - NIGHT');
  });

  it('carries a take across the page break with an arrow on each side, and names its shot in the key', () => {
    const doc = linedPagesDoc({ ...base, takes: [crossing], shotOf: () => '4B' });
    const tables = doc.blocks.filter((b): b is Extract<typeof b, { type: 'table' }> => b.type === 'table');
    const first = tables[0].rows.map((r) => r.tT);
    const second = tables[1].rows.map((r) => r.tT);
    expect(first.filter((c) => c === '↓').length).toBe(1);
    expect(second.filter((c) => c === '↑').length).toBe(1);
    expect(first).toContain('|');
    expect(tables[0].columns[0].label).toBe('4B-3 ●');
    expect(printHtml(doc)).toContain(`Take 3, shot 4B, circled: lines 38 to ${lines.length}`);
  });

  it('marks an off-camera run apart from an on-camera one, and leaves takes with no lines off the page', () => {
    const doc = linedPagesDoc({ ...base, takes: [offCamera, unlined] });
    const table = doc.blocks.find((b): b is Extract<typeof b, { type: 'table' }> => b.type === 'table')!;
    expect(table.columns.map((c) => c.key)).toEqual(['tU', 'text']);
    expect(table.rows[0].tU).toBe(':');
    expect(table.rows[5].tU).toBe('');
    expect(printHtml(doc)).toContain('Take 4: lines 1 to 2, off camera');
  });

  it('says so when no take is lined yet, and still prints the pages', () => {
    const html = printHtml(linedPagesDoc({ ...base, takes: [unlined] }));
    expect(html).toContain('No take has its lines logged yet');
    expect(html).toContain('Action 1.');
  });

  it('centres a centred line on its page, as the layout draws it', () => {
    const doc = linedPagesDoc({ ...base, lines: [{ type: 'section', text: '# Act one' }, { type: 'action', text: 'A door.' }], takes: [] });
    const table = doc.blocks.find((b): b is Extract<typeof b, { type: 'table' }> => b.type === 'table')!;
    const act = String(table.rows.find((r) => String(r.text).includes('ACT ONE'))!.text);
    const pad = act.length - act.trimStart().length;
    expect(pad).toBe(Math.round((4.25 - 1.5) * 10 - 'ACT ONE'.length / 2));
  });

  it('marks a take that runs through a page on one row with both arrows', () => {
    const spans = [{ take_id: 'T', page: 1, fromRow: 3, toRow: 3, continuesBefore: true, continuesAfter: true, off_camera: false, circle: false }];
    expect(barAt(spans, 'T', 1, 3)?.arrow).toBe('↕');
  });

  it('finds the same bar the screen draws', () => {
    const { spans } = linedPages(lines, [crossing]);
    expect(barAt(spans, 'T', 0, 0)).toBeNull();
    expect(barAt(spans, 'nope', 1, 0)).toBeNull();
  });
});
