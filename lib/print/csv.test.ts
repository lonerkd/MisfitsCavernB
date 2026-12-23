import { describe, it, expect } from 'vitest';
import { csvCell, csvFileName, docToCsv, hasTable } from './csv';
import type { PrintDoc } from './kit';

const doc = (blocks: PrintDoc['blocks']): PrintDoc => ({ title: 'Budget', kind: 'The Pier', blocks });

describe('csv from a printed document', () => {
  it('quotes what must be quoted, and neutralises a typed formula', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell(null)).toBe('');
    for (const evil of ['=HYPERLINK("http://x")', '+1+1', '@SUM(A1)', '-cmd|x']) expect(csvCell(evil).replace(/^"/, '').startsWith("'")).toBe(true);
    expect(csvCell('-12.5')).toBe('-12.5'); // a plain negative number stays a number
    expect(csvCell(42)).toBe('42');
  });

  it('quotes a semicolon (a list separator in some locales) and neutralises a leading tab or CR', () => {
    expect(csvCell('x;=HYPERLINK(1)')).toBe('"x;\'=HYPERLINK(1)"');
    expect(csvCell('\t=1+1')).toBe('"\'\t\'=1+1"');
    expect(csvCell('\r=1+1')).toBe('"\'\r\'=1+1"');
    for (const sep of [';', '\n', '\r', '\t']) expect(csvCell(`${sep}=1+1;y`), JSON.stringify(sep)).toContain(`${sep}'=1+1`);
  });

  it('neutralises a formula after an embedded separator, for a reader that splits on it', () => {
    expect(docToCsv({ kind: 'k', title: 't', blocks: [{ type: 'table', columns: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }], rows: [{ a: 'Camera', b: 'x;=1+1;y' }] }] } as never).split('\r\n')[1]).toBe('Camera,"x;\'=1+1;y"');
    for (const sep of [';', '\t', '\r', '\n']) expect(csvCell(`x${sep}=1`)).toContain(`${sep}'=1`);
    expect(csvCell('x;"=1')).toContain(";'");
    expect(csvCell('a; -5')).toBe('"a; -5"');
    expect(csvCell('a;-5')).toBe('"a;-5"');
  });

  it('defuses a second column that starts with a separator', () => {
    for (const sep of [';', '\n', '\r', '\t']) {
      const row = docToCsv({ kind: 'k', title: 't', blocks: [{ type: 'table', columns: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }], rows: [{ a: 'Camera', b: `${sep}=1+1;y` }] }] } as never).slice('A,B\r\n'.length);
      expect(row, JSON.stringify(sep)).toContain(`${sep}'=1+1`);
    }
  });

  it('writes each table with its header, its rows and its totals, tables apart by a blank line, CRLF', () => {
    const csv = docToCsv(doc([
      { type: 'section', title: 'A', blocks: [{ type: 'table', columns: [{ key: 'a', label: 'Line' }, { key: 'n', label: 'Amount' }], rows: [{ a: 'Camera, kit', n: 10 }, { a: 'Food', n: 5 }], totals: { a: 'Total', n: 15 } }] },
      { type: 'table', columns: [{ key: 'x', label: 'X' }], rows: [{ x: 1 }] },
      { type: 'table', columns: [{ key: 'x', label: 'Empty' }], rows: [] },
    ]));
    expect(csv).toBe('Line,Amount\r\n"Camera, kit",10\r\nFood,5\r\nTotal,15\r\n\r\nX\r\n1');
  });

  it('knows whether there is anything for a spreadsheet, and names the file safely', () => {
    expect(hasTable(doc([{ type: 'text', text: 'hi' }]))).toBe(false);
    expect(hasTable(doc([{ type: 'table', columns: [{ key: 'a', label: 'A' }], rows: [] }]))).toBe(false);
    expect(hasTable(doc([{ type: 'columns', columns: [[{ type: 'table', columns: [{ key: 'a', label: 'A' }], rows: [{ a: 1 }] }]] }]))).toBe(true);
    expect(csvFileName({ ...doc([]), kind: 'The Pier: 2026', title: '../Day 3 / Call sheet' })).toBe('the-pier-2026-day-3-call-sheet.csv');
    expect(csvFileName({ ...doc([]), kind: '', title: '' })).toBe('export.csv');
  });
});
