# 2026-12-11 — ScriptOS overhaul S1+S2: theme truth, preview first (3.70)

Owner (Dec 11 22:19): ScriptOS default/paper has the shot-picker contrast
class, preview is dark-mode, "the preview should be the first one", whole
thing needs optimization + overhaul design/logic/tools. Then "Go".

## Audit headline
The preview page was literal `#fff`/`#111` while its inner text (page labels,
draft date, empty state, note/boneyard/pagebreak lines, scene numbers) used
theme `--fg-dim`/`--fg-muted`: light-on-white in dark themes, dark-on-black
in paper + night preview. Same on the public share page's empty state.
Preview was also last: landing view Write, header/sheet order
Write/Board/Outline/Preview.

## Shipped in this PR
- Page tokens `--page-*` / `--page-night-*` (globals) own the preview page,
  LinePreview, and `/s/[token]` in every theme; no theme fg on print paper.
- Preview first: editor lands on Preview; desk header + phone view sheet
  order Preview/Write/Board/Outline (test-pinned).
- PreviewView dead imports stripped (~38 copy-pasted imports → 6).
- Ledger S3 chrome+Apple, S4 long-script/perf, S5 tools remain, in spec.

## Verification
Typecheck, lint, targeted tests and build run locally before push; results on
the PR's Verified line. E2E touched for the landing-view change.
