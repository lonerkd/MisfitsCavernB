# Script downloads keep non-English titles (3.45)

Every script export built its file name with `[^a-z0-9]`, so a title in Cyrillic, Japanese or Hindi
downloaded as a row of underscores and accented letters were lost. `fileBase` (`lib/scriptos/export.ts`)
keeps letters, marks and digits of any language and falls back to `script`. English titles are named as before.
Tests: `lib/scriptos/export-format.test.ts`.
