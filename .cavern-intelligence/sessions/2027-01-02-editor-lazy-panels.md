# Editor: four panels load only when opened

Measured with the attribution script from PR #2055 (`BUNDLE_STATS=1 npm run build`, then `node scripts/bundle-attribution.mjs --route /editor`), webpack build, clean `.next`, same commit before and after.

**/editor first load: 673.0 kB gz to 649.8 kB gz (23.2 kB, 3.4%).** `components/editor` fell from 82.7 to 71.7 kB. `npm run budget`: all 68 pages within budget; the `/editor` ceiling goes from 695 to 670 kB so the saving is kept.

What moved behind `lazyPanel` (offline-safe, same props, no look change):
- `SoundPanel` and `SceneReferencesPanel` (right rail tabs): fetched when their tab opens.
- `CharacterBibleModal`: fetched the first time the bible opens, then kept mounted so it closes with its own exit.
- `PhoneIdentitySheet`: only a phone renders its sheet, so a desktop never loads it.

Left as is, on purpose: `EditorRightPanels` (it holds the always-visible tab strip and shared wiring), `ScriptHistory` (its autosave runs on every page), `WritingLoop` (the status bar and typing hooks use it), `EditorCenterViews` (the views the writer is already in). `TimingPanel` and `ScriptKnowledgePanel` are already behind the lazy `ScriptAnalytics`.

Verified: 65 editor test files (334 tests) pass, `tsc --noEmit`, lint, `npm run build`, `npm run budget`. Not verified: a real phone or a slow connection (the wait before a panel first appears is one small chunk fetch, with the `lazyPanel` note offline).
