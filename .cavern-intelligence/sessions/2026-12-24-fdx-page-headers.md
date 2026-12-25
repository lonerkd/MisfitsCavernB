# 2026-12-24: .fdx import, page headers and footers (BACKLOG 3.56)

- **Reproduced** (`lib/scriptos/fdx-nested.test.ts`): a document's `<HeaderAndFooter>` paragraphs arrived as script lines (a lone `.` from the page-number header).
- **Fixed** in `lib/scriptos/import.ts`: the block is removed before paragraphs are read, as the title page already was.
- No file from Final Draft itself was available; the test follows its shape.

**Verified:** see the PR's Verified line.
