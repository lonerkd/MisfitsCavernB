# Session - 2026-12-25: the tool's guide note reads the structure answer (BACKLOG 3.58 P3)

`ToolGuidance` passed `structure: null` to the guide, so a structure-dependent step list could differ from the Path's by that one answer. It now reads the brief's structure answer (`structureAnswer`, the hub's own rule) through `useProjectBrief`, so the note in a tool and the Path agree. The other left half, the step's brief question asked in the tool, was already built by brief/guide Slice 2: `BriefHints` and `StudioBriefAsk` ask the question a tool owns in place in Crew, Breakdown, Cast, Schedule, Story, Post and Share (`questionOwner`); a tool that owns no question has nothing to ask, which was the design call: no second question UI inside the note. No migration.

**Verified:** typecheck, eslint, `ToolGuidance.test.tsx` (the guide is read with the brief's structure and format).
