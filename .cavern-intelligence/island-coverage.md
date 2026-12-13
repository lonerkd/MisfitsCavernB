# The island coverage reference

> **Generated** by `npm run island:coverage` from the source — never edit by hand. `lib/island/coverage.test.ts` fails when this file is stale. It is step 0 of [the island plan](plans/2026-11-02-island-at-every-size.md): the island is only as deep as what pages tell it, so this is what the design is argued from.

**9 stages** (a page describing itself to the island) and **2 zones** (a hover or focus area with its own controls) are registered. Areas with no stage get only a fallback name and next places from `lib/island/routes.ts`.

## Areas with no stage

`/admin` · `/auth` · `/call` · `/cast` · `/cavern` · `/community` · `/hub` · `/profile` · `/settings` · `/showcase` · `/split` · `/today` · `/welcome`

## Registrations

| Where | Kind | Title | Fields | Jumps | Toggles | Actions |
| --- | --- | --- | --- | --- | --- | --- |
| `app/(suite)/crew/page.tsx` | stage | Crew | `On this project (conditional)` · `Shown (conditional)` · `Open to work (conditional)` | — | — | — |
| `app/(suite)/editor/page.tsx` | stage | (computed) | `Scene` · `Words` · `Pages` · `Save` | — | — | — |
| `app/(suite)/jobs/page.tsx` | stage | (computed) | `Open` · `Shown (conditional)` · `Mine (conditional)` | — | — | — |
| `app/(suite)/portfolio/page.tsx` | stage | (computed) | `Works` | — | — | — |
| `app/(suite)/projects/page.tsx` | stage | Projects | `Total` | — | — | — |
| `app/(suite)/studio/page.tsx` | stage | Studio | `Section` | `(computed)` (computed) | — | — |
| `components/audio/SceneTimeline.tsx` | stage | Sound | `Scenes` · `No music` · `Playing (conditional)` | — | — | — |
| `components/editor/EditorCenterViews.tsx` | zone | (computed) | `Cast` · `Words` | — | — | **2** `jump-scene` → Jump to Scene |
| `components/lounge/useLounge.ts` | stage | (computed) | `Online` · `Msgs` · `Unread (conditional)` | — | — | — |
| `components/projects/hub/HubIslandControls.tsx` | stage | (none) | — | `need:…` (computed) (conditional) · `suggestion:…` (computed) (conditional) | — | — |
| `components/studio/CrewBoards.tsx` | zone | (computed) | `Role` · `Status` | — | — | **5** `message-crew` → Message in Lounge |

**Stages carry no controls** (owner, 2026-12-11: the island switches, workflows control): a stage publishes fields and **jumps** (go-fix-this switching verbs, no deck letter key — pressed, or arrows + Enter). Only a **zone** (the hovered thing) may publish toggles/actions, and those take the **deck keys** (bold): an action with a slot (`lib/island/slots.ts`) has the same key wherever its zone is; the rest fill the free digits, then the Shift row (⇧1–⇧9). Tab (project), Q–P (apps), ~ (search), \ (split), 0 (the Map) and Z (undo) are the island's own verbs and are never handed out. A `≈` means a conditional control comes before an unslotted one, so its key can move.

Titles and labels shown as `…` or `(computed)` are built at run time (a count, a name); the table lists what the source says.
