import { describe, it, expect } from 'vitest';
import { budgetSpreadsheetXml } from './budget-sheet';
import { spreadsheetXmlToXlsx } from './xlsx';
import { crc32, zipStored } from './zip-write';
import { entriesOf, bytesOf } from '@/lib/scriptos/zip';

const input = {
  project: 'Harbor & Co', generated: '25 Dec 2026',
  totals: { planned: 1500, committed: 200, paid: 300, left: 1000 },
  labourPaid: 0, unassigned: { committed: 0, paid: 0 },
  lines: [
    { category: 'Camera', description: '=HYPERLINK("x")', planned: 1000, committed: 100, paid: 200, left: 700, above: false },
    { category: 'Cast', description: 'Lead', planned: 500, committed: 100, paid: 100, left: 300, above: true },
  ],
};

describe('zipStored', () => {
  it('matches the known CRC-32 check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('writes a Zip the repo reader reads back byte for byte', async () => {
    const zip = zipStored([{ name: 'a.txt', data: 'héllo' }, { name: 'dir/b.xml', data: new Uint8Array([1, 2, 3]) }]);
    const entries = entriesOf(zip, 'test');
    expect(entries.map((e) => e.name)).toEqual(['a.txt', 'dir/b.xml']);
    expect(new TextDecoder().decode(await bytesOf(zip, entries[0]))).toBe('héllo');
    expect([...(await bytesOf(zip, entries[1]))]).toEqual([1, 2, 3]);
  });
});

describe('spreadsheetXmlToXlsx', () => {
  const files = async () => {
    const zip = spreadsheetXmlToXlsx(budgetSpreadsheetXml(input));
    const out: Record<string, string> = {};
    for (const e of entriesOf(zip, 'xlsx')) out[e.name] = new TextDecoder().decode(await bytesOf(zip, e));
    return out;
  };

  it('has the parts of a workbook', async () => {
    const f = await files();
    expect(Object.keys(f).sort()).toEqual(['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml']);
  });

  it('carries every row, with numbers as numbers and text escaped and formula-safe', async () => {
    const sheet = (await files())['xl/worksheets/sheet1.xml'];
    expect(sheet.match(/<row /g)?.length).toBe(budgetSpreadsheetXml(input).match(/<Row>/g)?.length);
    expect(sheet).toContain('Harbor &amp; Co');
    expect(sheet).toContain("&apos;=HYPERLINK(&quot;x&quot;)"); // a typed formula stays text
    expect(sheet).toMatch(/<c r="D\d+" s="\d+"><v>1500<\/v><\/c>/); // the grand total is a number
    expect(sheet).not.toContain('ss:');
  });

  it('keeps column widths and gives every cell a style that exists', async () => {
    const f = await files();
    expect(f['xl/worksheets/sheet1.xml']).toContain('<cols><col min="1" max="1" width="10"');
    const xfs = Number(/<cellXfs count="(\d+)"/.exec(f['xl/styles.xml'])![1]);
    for (const m of f['xl/worksheets/sheet1.xml'].matchAll(/ s="(\d+)"/g)) expect(Number(m[1])).toBeLessThan(xfs);
  });
});
