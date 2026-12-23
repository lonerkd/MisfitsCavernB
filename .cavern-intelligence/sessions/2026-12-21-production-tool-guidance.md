# 2026-12-21 — Production P3, first slice: the guide's step at the top of the tool

`components/guides/ToolGuidance.tsx`, mounted once in `ProductionTab` (so every one of its tools gets it, keyed by the view): the guide's step that lives in the open tool (`stepForTool`: the guide's own next step if it is here, else the first open step whose place is this Production view), its `do` line and tip, **I did this** (a hand-ticked step; a self-ticking one says it ticks itself), **Not now** (until the tool is opened again) and **Mute for this project** (`useGuidance.setMuted`, the account's own switch). It reads the same `useGuideView` as the Path's Next card. Nothing shows when guidance is off for the account or project, muted, the guide is put away, or no step belongs to the tool.

**Left:** see backlog P3 (the tool's brief question, the same on Story/Post/Share, the structure answer).

Verified: unit tests (`tool-guidance` 3, `ToolGuidance` component 6), tsc, eslint; production build on the local stack and `e2e/tool-guidance.spec.ts` (Money shows "Set a budget"; muting from the tool removes it, still gone after a reload), and the screenshot looked at.
