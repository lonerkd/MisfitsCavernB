# Preview takes the element styles; references panel uses locked numbers (4.9)

No migration.

- The editor's Preview now draws a scene heading, character name, parenthetical or transition in the look the writer chose on the Title Page (bold, italic, both), matching the PDF. A kind with no chosen look is drawn as before. `PreviewView` reads `titlePage.styles` through `parseStyles` and hands each line an `elementStyle`; `LinePreview` applies it.
- The references panel (`SceneReferencesPanel`) shows "Scene 12A" for a locked script instead of the position; the link into the Library still goes by position, as that filter does.
- Not done: the FDX export does not take the styles. The attribute Final Draft reads for bold and italic on a text run is not confirmed and the FDX mapping is unverified in Final Draft itself, so writing it would be a guess. Recorded in `backlog-detail.md` 4.9.

Verified: unit tests for both (63 editor files, 331 tests passed), lint 0 errors, typecheck clean; looked at the Preview in a browser at 1400 px on the local stack with character bold italic and transition italic set on the Title Page (computed font style and weight checked, screenshot read). The panel label is covered by a unit test only.
