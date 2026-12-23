# Session - 2026-12-22: words typed while a script opens are kept

`useScriptSync` published the restored document over the textarea, so anything typed while the stored copy and the server were being read was lost. It now takes the difference from the words on screen at open and merges it into the restored document (`mergeScriptTexts`), then asks for a save. `lib/scriptos/sync.test.tsx` and `e2e/editor-open-typing.spec.ts`. Seen before in BACKLOG 4.12 (2026-12-05).
