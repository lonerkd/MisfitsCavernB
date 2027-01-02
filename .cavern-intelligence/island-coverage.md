# The island coverage reference

> **Generated** by `npm run island:coverage` from the source — never edit by hand. `lib/island/coverage.test.ts` fails when this file is stale. It is step 0 of [the island plan](plans/2026-11-02-island-at-every-size.md): the island is only as deep as what pages tell it, so this is what the design is argued from.

**14 stages** (a page describing itself to the island) and **31 zones** (a hover or focus area with its own controls) are registered. Areas with no stage get only a fallback name and next places from `lib/island/routes.ts`.

## Areas with no stage

`/auth` · `/call` · `/cavern` · `/community` · `/help` · `/hub` · `/showcase` · `/split` · `/today` · `/welcome`

## Registrations

| Where | Kind | Title | Fields | Jumps | Toggles | Actions |
| --- | --- | --- | --- | --- | --- | --- |
| `app/(suite)/admin/page.tsx` | zone | (computed) | `Waiting` | — | — | **2** `open-admin-…` → … |
| `app/(suite)/admin/page.tsx` | stage | Admin | `Waiting` | — | — | — |
| `app/(suite)/cast/page.tsx` | zone | (computed) | `Tape` | — | — | **2** `open-tape-…` → Open tape link · **9** `withdraw-tape-…` Withdraw tape (conditional) |
| `app/(suite)/cast/page.tsx` | stage | Your tapes | `Sent` | — | — | — |
| `app/(suite)/crew/page.tsx` | zone | (computed) | `Craft` · `Status` | — | — | **2** `open-crew-…` → Open profile · **5** `message-crew-…` → Message in Lounge |
| `app/(suite)/crew/page.tsx` | stage | Crew | `On this project (conditional)` · `Shown (conditional)` · `Open to work (conditional)` | — | — | — |
| `app/(suite)/direct/[projectId]/page.tsx` | stage | (computed) | `Day (conditional)` · `Now (conditional)` | — | — | — |
| `app/(suite)/jobs/page.tsx` | stage | (computed) | `Open` · `Shown (conditional)` · `Mine (conditional)` | — | — | — |
| `app/(suite)/portfolio/page.tsx` | stage | (computed) | `Works (conditional)` | — | — | — |
| `app/(suite)/portfolio/page.tsx` | zone | (computed) | `Role` · `Year (conditional)` | — | — | **2** `open-work-…` (computed) · **6** `share-work-…` Open link (conditional) |
| `app/(suite)/profile/page.tsx` | stage | Profile | `Scripts (conditional)` · `Projects (conditional)` · `Jobs (conditional)` | — | — | — |
| `app/(suite)/projects/page.tsx` | zone | (computed) | `Phase` · `Ready (conditional)` | — | — | **2** `open-project-…` → Open project · **3** `write-project-…` → Write · **9** `archive-project-…` (computed) (conditional) |
| `app/(suite)/projects/page.tsx` | stage | Projects | `Total` | — | — | — |
| `app/(suite)/settings/page.tsx` | zone | (none) | `Settings` | — | — | **7** `view-…` → … |
| `app/(suite)/settings/page.tsx` | stage | Settings | `Searching (conditional)` | — | — | — |
| `app/(suite)/studio/page.tsx` | stage | Studio | `Section` | `(computed)` (computed) | — | — |
| `app/(suite)/welcome/page.tsx` | zone | (computed) | `Start` | — | — | **1** `welcome-…` → … |
| `components/audio/SceneTimeline.tsx` | stage | Sound | `Scenes` · `No music` · `Playing (conditional)` | — | — | — |
| `components/community/YourDay.tsx` | zone | … · Day … | `Call` | — | — | **8** `onset-…` → Open On Set (conditional) · **2** `callsheet-…` → Call sheet |
| `components/community/YourDay.tsx` | zone | (computed) | `Invitation` | — | — | **1** `accept-…` Accept invitation · **9** `decline-…` Decline |
| `components/community/YourDay.tsx` | zone | (computed) | `Task` | — | — | **1** `done-…` Mark done · **2** `open-task-…` → Open project |
| `components/community/YourDay.tsx` | zone | (computed) | `Unread` | — | — | **5** `open-unread-…` → Open in Lounge |
| `components/community/YourDay.tsx` | zone | (computed) | `Update` | — | — | **2** `open-update-…` → Open update |
| `components/editor/EditorCenterViews.tsx` | zone | (computed) | `Cast` · `Words` | — | — | **2** `jump-scene` → Jump to Scene |
| `components/editor/useEditorPill.ts` | stage | (computed) | `Scene` · `Words` · `Pages` · `Save` | — | — | — |
| `components/jobs/JobCards.tsx` | zone | (computed) | `Role` · `Posted` | — | — | **2** `open-job-…` → Open posting · **1** `apply-job-…` Apply (conditional) · **9** `more-job-…` More actions |
| `components/jobs/JobCards.tsx` | zone | (computed) | `Role` · `Status` | — | — | **9** `close-job-…` Close posting (conditional) |
| `components/lounge/ChannelRail.tsx` | zone | (computed) | `Channel` · `In the room (conditional)` · `Unread (conditional)` | — | — | **1** `open-channel-…` (computed) |
| `components/lounge/CrewList.tsx` | zone | (computed) | `Role` · `Status` | — | — | **5** `message-…` → Message … |
| `components/lounge/useLounge.ts` | stage | (computed) | `Online` · `Msgs` · `Unread (conditional)` | — | — | — |
| `components/progress/NextPress.tsx` | zone | Also open | — | — | — | **9** `why` (computed) |
| `components/projects/hub/HubIslandControls.tsx` | stage | (none) | — | `need:…` (computed) (conditional) · `suggestion:…` (computed) (conditional) | — | — |
| `components/studio/boards/BoardsPanel.tsx` | zone | (computed) | `Board` | — | — | **2** `open-board-…` → Open board · **3** `rename-board-…` Rename board (conditional) · **6** `share-board-…` (computed) (conditional) · **9** `delete-board-…` Delete board (conditional) |
| `components/studio/boards/BoardsPanel.tsx` | zone | (computed) | `Card` · `Pins (conditional)` | — | — | **2** `select-card-…` → Select card · **3** `edit-card-…` Edit note (conditional) · **7** `open-thing-…` Open card (conditional) · **1** `branch-card-…` Branch from here (conditional) · **4** `front-card-…` Bring to front (conditional) · **9** `remove-card-…` Remove from board (conditional) |
| `components/studio/CrewBoards.tsx` | zone | (computed) | `Role` · `Status` | — | — | **5** `message-crew` → Message in Lounge |
| `components/studio/production/BreakdownView.tsx` | zone | (computed) | `Category` · `Status` · `Scenes` | — | — | **2** `open-element-…` (computed) |
| `components/studio/production/BreakdownView.tsx` | zone | (computed) | `Category` · `Status` | — | — | **2** `open-element-…` → Open element |
| `components/studio/production/MoneyView.tsx` | zone | … · … | `Hours` · `Status` | — | — | **1** `approve-hours-…` Approve hours (conditional) · **9** `reject-hours-…` Reject hours (conditional) |
| `components/studio/production/MoneyView.tsx` | zone | (computed) | `Amount` · `Status` | — | — | **1** `mark-paid-…` Mark paid (conditional) · **9** `remove-spend-…` Remove spend |
| `components/studio/production/StripboardView.tsx` | zone | …. … | `Day` · `Status` · `Pages` | — | — | **2** `open-strip-…` → Open scene card · **1** `mark-strip-…` Mark … · **9** `move-later-strip-…` Move to Day … · **3** `move-earlier-strip-…` Move to Day … (conditional) |
| `components/studio/StudioSections.tsx` | zone | (computed) | `Section` | — | — | **2** `open-section-…` → Open … |
| `components/studio/StudioSections.tsx` | zone | (computed) | `(computed)` | — | — | **2** `open-tool-…` → Open … |
| `components/studio/tabs/ShareTab.tsx` | zone | (computed) | `Visibility` | — | — | **6** `set-visibility-…` Set visibility: … (conditional) |
| `components/studio/tabs/ShareTab.tsx` | zone | (computed) | `Lookbook` · `Scenes` | — | **1** `In the lookbook (conditional)` | — |
| `components/studio/tabs/ShareTab.tsx` | zone | Share link | `Link` | — | — | **6** `copy-share-link` Copy link · **2** `preview-share-link` → Preview lookbook |

**Stages carry no controls** (owner, 2026-12-11: the island switches, workflows control): a stage publishes fields and **jumps** (go-fix-this switching verbs, no deck letter key — pressed, or arrows + Enter). Only a **zone** (the hovered thing) may publish toggles/actions, and those take the **deck keys** (bold): an action with a slot (`lib/island/slots.ts`) has the same key wherever its zone is; the rest fill the free digits, then the Shift row (⇧1–⇧9). Tab (project), Q–P (apps), ~ (search), \ (split), 0 (the Map) and Z (undo) are the island's own verbs and are never handed out. A `≈` means a conditional control comes before an unslotted one, so its key can move.

Titles and labels shown as `…` or `(computed)` are built at run time (a count, a name); the table lists what the source says.
