# 2026-12-25: the budget's Excel button writes a real .xlsx (4.6)

`lib/studio/zip-write.ts` (a stored-entry Zip writer with CRC-32, no library) and `lib/studio/xlsx.ts` turn the sheet `budgetSpreadsheetXml` lays out (SpreadsheetML 2003)
into an Office Open XML workbook: the same rows, cell styles and column widths. The Excel button on Studio › Production › Money now downloads `budget-<project>.xlsx`
(`PrintButton`'s `excel` may return bytes; `downloadBytes` in `lib/print/download.ts`). The Movie Magic file itself stays unbuilt (no public spec).

**Checked:** unit tests (CRC-32 check value, Zip round trip through the repo's own reader, workbook parts, styles in range, numbers as numbers, text escaped and formula-safe);
a generated file loads in openpyxl (rows, number format, bold) and converts in LibreOffice. **Not checked:** Excel or Numbers themselves.
