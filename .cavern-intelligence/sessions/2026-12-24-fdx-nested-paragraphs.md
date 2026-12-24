# 2026-12-24: .fdx import, paragraphs inside a paragraph (BACKLOG 3.56)

- **Reproduced** (`lib/scriptos/fdx-nested.test.ts`): a Final Draft script note replaced the line it was attached to, and a scene summary replaced the scene heading. The paragraph pattern ended at the nested `</Paragraph>`.
- **Fixed** in `lib/scriptos/import.ts`: nested ones come out first. A note is kept as `[[note]]` after its element or speech; a summary as a `= synopsis`.
- The test files are written to Final Draft's shape; no file from Final Draft itself was available.
- Left: page breaks (`StartsNewPage`) are not imported.

**Verified:** see the PR's Verified line.
