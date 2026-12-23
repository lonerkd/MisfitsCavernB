# 2026-12-12 — ScriptOS overhaul S3: chrome + Apple anchors (3.70)

Owner (Dec 11 22:19, Dec 12 00:03 "K cont"): continue S3–S5. S0–S2 landed
in #1113 (preview first, page theme truth).

## Shipped in this PR
- Header view switcher: hand-rolled pills → `TabStrip` (navigation language,
  Run B) — Preview/Write/Board/Outline as a real tablist, test-pinned
  (`EditorHeader.test.tsx`).
- Revision mode: ad-hoc toggle button → `DiscSwitch` (state in words,
  Draft Mode / Blue Revision), literal `#4db8ff` gone for `--info`.
- Right rail tabs (Scene/Sound/Script/Notes): hand-rolled underline buttons
  with `aria-pressed` → same `TabStrip`; section count pill → plain metadata
  text.
- Dead-import strip: `EditorHeader` + `WriteView` carried ~40 copy-pasted
  imports each from the page extraction; both now import only what they use.
  Lint suppressions pruned (EditorHeader's 101 unused-var suppressions gone;
  baseline only shrinks).
- Apple anchors: desk header side padding now reads
  `max(20px, var(--mc-safe-left/right))` so a landscape phone's notch /
  Dynamic Island side never sits under the back link or Export. Phone bar,
  tool strip and status bar already carried safe-area insets (Run C audit);
  script area stays barless on phones.
- E2E: view switches are tabs now (`scene-numbers-lock`, `story-interview`).

## Verification
Typecheck, lint (0 errors; 6 pre-existing warnings elsewhere), targeted
tests and build run locally before push; results on the PR's Verified line.
E2E specs updated for the tab roles; they run in the scheduled suite.
