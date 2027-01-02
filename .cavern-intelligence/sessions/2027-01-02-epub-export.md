# 2027-01-02: export a screenplay as an ePub (wishlist 4.9)

Export › E-book (.epub) for a screenplay. `lib/scriptos/epub.ts` writes an ePub 3 book from the same parsed lines as the RTF and web-page exports (`screenplayParts`): a title, a byline, slug lines as headings, character, dialogue, parenthetical and transition classes, bold, italic and underline from the script's emphasis, private notes left out. It builds its own stored zip (mimetype first, uncompressed; CRC32 per file), so there is no new dependency, and it is loaded only when the menu item is chosen (`useScriptExport`). No migration.

**Verified:** `lib/scriptos/epub.test.ts` (container order and stored mimetype, a CRC32 check of every file against the standard vector, headings, dialogue, emphasis, escaping and private text, the package metadata and table of contents); EPUBCheck 5.x (`epubcheck-static`) on a sample export: 0 fatals, 0 errors, 0 warnings, 0 infos; typecheck, lint, the `lib/scriptos` and `components/editor` unit tests (1,387 passed); `e2e/epub-export.spec.ts` against a local stack and a production build (listed in the PR). Not tried: a real reader (Apple Books, Kindle, Kobo, Calibre); only EPUBCheck and the spec read the file.

**Left:** a cover image; per-scene chapters and a table of contents by scene; an ePub for the other formats (they offer PDF and text).
