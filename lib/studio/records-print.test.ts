import { describe, it, expect } from 'vitest';
import { RECORD_PRINT, recordKindOfView, recordsDoc } from './records-print';
import { printHtml } from '@/lib/print/kit';
import { PRODUCTION_VIEWS } from '@/lib/os/progress';

describe('printing the role tools', () => {
  it('every record tool has a spec on a real Production view, and each view maps back to its kind', () => {
    const kinds = Object.keys(RECORD_PRINT) as Array<keyof typeof RECORD_PRINT>;
    expect(kinds).toHaveLength(23);
    for (const k of kinds) {
      expect(PRODUCTION_VIEWS as readonly string[], k).toContain(RECORD_PRINT[k].view);
      expect(recordKindOfView(RECORD_PRINT[k].view), k).toBe(RECORD_PRINT[k].retired ? null : k);
      expect(RECORD_PRINT[k].columns.length, k).toBeGreaterThan(1);
    }
    expect(recordKindOfView('breakdown')).toBeNull();
    // Permits print as Paperwork's permits now; the old list's spec stays for its rows.
    expect(recordKindOfView('permit')).toBeNull();
  });

  it('carries the project’s logo into the document', () => {
    const doc = recordsDoc({ kind: 'costumes', project: 'The Pier', logo: 'https://cdn.test/logo.png', generated: 'd', rows: [] });
    expect(doc.logo).toBe('https://cdn.test/logo.png');
    expect(printHtml(doc)).toContain('<img class="logo" src="https://cdn.test/logo.png" alt="">');
  });

  it('prints a tool’s records in its columns, with the project as the kind and the entry count', () => {
    const doc = recordsDoc({ kind: 'costumes', project: 'The Pier', accent: '#0f766e', generated: 'd', rows: [
      { id: '1', character: 'MAYA', scene: '12', change: 'Wet coat', status: 'ready' }, { id: '2', character: 'LUIS', scene: '', change: null, status: 'fitting' },
    ] });
    expect(doc).toMatchObject({ title: 'Costumes', kind: 'The Pier', accent: '#0f766e', orientation: 'portrait' });
    const html = printHtml(doc);
    for (const s of ['MAYA', 'Wet coat', 'ready', 'fitting', '<dt>Entries</dt><dd>2</dd>']) expect(html).toContain(s);
  });

  it('resolves a linked scene and character over the typed text, and prints a circled flag as Yes', () => {
    const html = printHtml(recordsDoc({ kind: 'costumes', project: 'P', generated: 'd', rows: [{ id: '1', character: 'old', scene: 'old', status: 'ready' }], sceneOf: () => '12, 14', characterOf: () => 'MAYA' }));
    expect(html).toContain('<td class="left">MAYA</td><td class="left">12, 14</td>');
    const sup = printHtml(recordsDoc({ kind: 'scriptNotes', project: 'P', generated: 'd', rows: [{ id: '1', scene: '3', circle: true }, { id: '2', scene: '4', circle: false }] }));
    expect(sup).toContain('>Yes<');
  });

  it('says so when there is nothing logged, and wide tools print in landscape', () => {
    expect(printHtml(recordsDoc({ kind: 'gear', project: 'P', generated: 'd', rows: [] }))).toContain('Nothing has been logged yet.');
    expect(recordsDoc({ kind: 'cameraReports', project: 'P', generated: 'd', rows: [] }).orientation).toBe('landscape');
  });
});

describe('script supervisor notes print the lined run of each take', () => {
  it('writes the lines a take covers, with off camera, and nothing for an unlined take', () => {
    const html = printHtml(recordsDoc({ kind: 'scriptNotes', project: 'P', generated: 'd', rows: [
      { id: '1', scene: '3', take: '2A', from_line: 3, to_line: 5, circle: true },
      { id: '2', scene: '3', take: '2B', from_line: 7, off_camera: true },
      { id: '3', scene: '3', take: '2C' },
    ] }));
    expect(html).toContain('3–5');
    expect(html).toContain('7 off camera');
    expect(html).toContain('Lines');
  });

  it('prints a take’s continuity photo by title, and nothing for a take with no photo or an unknown one', () => {
    const titles = new Map([['m1', 'Maya, coat, take 2']]);
    const doc = recordsDoc({ kind: 'scriptNotes', project: 'P', generated: 'd', mediaTitle: (id) => titles.get(id) ?? null, rows: [
      { id: '1', scene: '3', take: '2', media_id: 'm1' },
      { id: '2', scene: '3', take: '3', media_id: 'gone' },
      { id: '3', scene: '3', take: '4', media_id: null },
    ] });
    const table = doc.blocks[0] as { columns: Array<{ key: string }>; rows: Array<Record<string, unknown>> };
    expect(table.columns.map((c) => c.key)).toContain('photo');
    expect(table.rows.map((r) => r.photo)).toEqual(['Maya, coat, take 2', null, null]);
    const html = printHtml(doc);
    expect(html).toContain('Maya, coat, take 2');
    expect(html).toContain('>Photo<');
    expect(html).not.toContain('gone');
  });

  it('prints the music cue sheet in cue-number order with running times, not as typed', () => {
    const doc = recordsDoc({ kind: 'cues', project: 'Harbour', accent: null, logo: null, generated: '18 Nov 2026', rows: [
      { id: 'b', cue: '1M10', title: 'Chase', tcIn: '1:00', tcOut: '2:30' },
      { id: 'a', cue: '1M2', title: 'Theme', tcIn: '0:10', tcOut: '0:40' },
    ] as never });
    const table = doc.blocks[0] as { rows: Array<Record<string, unknown>> };
    expect(table.rows.map((r) => r.cue)).toEqual(['1M2', '1M10']);
    expect(table.rows.map((r) => r.duration)).toEqual(['0:30', '1:30']);
  });
});
