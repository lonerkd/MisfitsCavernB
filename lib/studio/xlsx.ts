// A real .xlsx from the budget sheet. `budgetSpreadsheetXml` (lib/studio/budget-sheet.ts) lays the budget out once, as SpreadsheetML 2003;
// this reads that layout back (it is our own output, so its shape is known) and writes the same rows, styles and column widths as an
// Office Open XML workbook, which Excel, Numbers and Sheets open without the "file format does not match" warning. Pure.

import { zipStored } from './zip-write';

const STYLE_IDS = ['Default', 'title', 'muted', 'head', 'headr', 'group', 'sub', 'tot', 'grand', 'num', 'subn', 'totn', 'grandn'] as const;

// fonts: 0 normal, 1 bold, 2 title, 3 muted. fills: 0 none, 1 gray125 (both required by the format), 2.. the greys.
const FILLS = ['D9D9D9', 'EDEDED', 'F7F7F7', 'E2E2E2', 'C9C9C9'];
const fillIdx = (hex: string) => FILLS.indexOf(hex) + 2;
const NUMFMT = 164;

interface Xf { font: number; fill: number; right: boolean; num: boolean }
const XF: Record<(typeof STYLE_IDS)[number], Xf> = {
  Default: { font: 0, fill: 0, right: false, num: false },
  title: { font: 2, fill: 0, right: false, num: false },
  muted: { font: 3, fill: 0, right: false, num: false },
  head: { font: 1, fill: fillIdx('D9D9D9'), right: false, num: false },
  headr: { font: 1, fill: fillIdx('D9D9D9'), right: true, num: false },
  group: { font: 1, fill: fillIdx('EDEDED'), right: false, num: false },
  sub: { font: 1, fill: fillIdx('F7F7F7'), right: false, num: false },
  tot: { font: 1, fill: fillIdx('E2E2E2'), right: false, num: false },
  grand: { font: 1, fill: fillIdx('C9C9C9'), right: false, num: false },
  num: { font: 0, fill: 0, right: true, num: true },
  subn: { font: 1, fill: fillIdx('F7F7F7'), right: true, num: true },
  totn: { font: 1, fill: fillIdx('E2E2E2'), right: true, num: true },
  grandn: { font: 1, fill: fillIdx('C9C9C9'), right: true, num: true },
};

const stylesXml = (): string => {
  const xfs = STYLE_IDS.map((id) => {
    const x = XF[id];
    return `<xf numFmtId="${x.num ? NUMFMT : 0}" fontId="${x.font}" fillId="${x.fill}" borderId="0" xfId="0" applyFont="1"${x.fill ? ' applyFill="1"' : ''}${x.num ? ' applyNumberFormat="1"' : ''}${x.right ? ' applyAlignment="1"><alignment horizontal="right"/></xf>' : '/>'}`;
  });
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="${NUMFMT}" formatCode="#,##0.00;[Red]\\-#,##0.00"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font><font><sz val="10"/><color rgb="FF666666"/><name val="Calibri"/></font></fonts>
<fills count="${2 + FILLS.length}"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${FILLS.map((h) => `<fill><patternFill patternType="solid"><fgColor rgb="FF${h}"/><bgColor indexed="64"/></patternFill></fill>`).join('')}</fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
};

const colName = (i: number): string => String.fromCharCode(65 + i);

/** The workbook for a sheet written by `budgetSpreadsheetXml`: the same rows, cell styles and column widths. */
export function spreadsheetXmlToXlsx(xml: string, sheetName = 'Budget'): Uint8Array {
  const widths = [...xml.matchAll(/<Column ss:Width="(\d+)"\/>/g)].map((m) => Math.round(Number(m[1]) / 7 * 10) / 10);
  const rows: string[] = [];
  let r = 0;
  for (const rm of xml.matchAll(/<Row>(.*?)<\/Row>/gs)) {
    r++;
    const cells: string[] = [];
    let c = 0;
    for (const cm of rm[1].matchAll(/<Cell(?: ss:StyleID="(\w+)")?(?:\/>|>(?:<Data ss:Type="(String|Number)">(.*?)<\/Data>)?<\/Cell>)/gs)) {
      const ref = `${colName(c)}${r}`;
      const id = (cm[1] ?? 'Default') as (typeof STYLE_IDS)[number];
      const s = Math.max(0, STYLE_IDS.indexOf(id));
      if (cm[2] === 'Number') cells.push(`<c r="${ref}" s="${s}"><v>${cm[3]}</v></c>`);
      else if (cm[2] === 'String') cells.push(`<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${cm[3]}</t></is></c>`);
      else cells.push(`<c r="${ref}" s="${s}"/>`);
      c++;
    }
    rows.push(`<row r="${r}">${cells.join('')}</row>`);
  }
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData></worksheet>`;
  const name = sheetName.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
  return zipStored([
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: stylesXml() },
    { name: 'xl/worksheets/sheet1.xml', data: sheet },
  ]);
}
