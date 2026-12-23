# Studio IA slice 1: six tabs, Story and Library sections (2026-12-10)

Owner-approved restructure ("Spec it, then build it", "Agreed on all"): the
Studio goes from nine tabs to six — Overview · Story · Library · Production ·
Post · Share. Slice 1 of the spec; Sound folding into the Library and the
`/projects/[id]/world` redirect are slice 2 (backlog 3.66).

What changed:

- **Story** is one surface: Story (beats + characters) · Scenes · Breakdown ·
  World (canon: places, rules, lore, timeline), with a whole-card door from
  World to the Library's mood boards — world references are material, not
  canon. The script itself stays in ScriptOS.
- **Library** is the material layer: References · Mood boards · Pitch ·
  Promos as `?section=` addresses. Pitch keeps a door to the pitch board
  editor (`/projects/[id]/pitch` unchanged); Promos keeps its
  distribution-module gate and delivery-phase lock as a section. Share drops
  "& Pitch" from its title; lookbook curation stays there.
- **Finding references**: the grid filters by where an item is used (On
  scenes / Unfiled / In lookbook) beside kind, board and search; the empty
  state leads with Find references (film stills, Openverse).
- **No link breaks**: `resolveStudioAddress` (`lib/os/studio-tabs.ts`,
  unit-tested) maps every old address — `?tab=scenes|pitch|promos`,
  `?tab=library&view=boards`, `?tab=production&view=breakdown` — onto its new
  section and the Studio rewrites the address in place. Internal callers
  (Overview stats, hub promos door, editor scene references, brief gap,
  search scene hit, split surfaces, readiness/milestone/needs places,
  annotations) emit the new addresses directly. Production now opens on
  Readiness, since Breakdown lives in Story.
- Phase locks follow the work: Scenes/Breakdown/Promos sections carry the
  lock their tab/tool had (`STUDIO_SECTION_TOOL`). Notes projects keep
  Overview · Library · Share, with References · Mood boards inside Library.
- Docs: bible ch. 5 tabs table rewritten; backlog 3.66 records the remaining
  slices. No schema, no migration.

Budget: `/projects/[id]` and `/projects/[id]/pitch` measured 0.2/0.7 kB over
before #1086's lazy-load landed and lowered both lines; rebased onto it, its
numbers stand. `/lounge` measured 0.2 kB over (the pocket resolver's new
import); raised by 1 kB, the measured amount.

Verified: typecheck (app + e2e) clean; lint 0 errors (6 pre-existing
warnings); targeted unit tests green (studio-tabs address resolution,
MediaGrid linkage, header-order, split, search, brain island/needs/rank,
BrainIslandControls — 127 passed, split re-run 36/36 after the Readiness
default); sync-intel and bible regenerated. The full unit suite and the
production build were OOM-killed locally under parallel-agent load on this
VM (load >20, several sibling worktrees building at once), and this session
has no Docker/browser for the local-stack look — CI and the preview are the
judge for those, and the preview still wants a by-eye pass on Story/Library
sections before this is called done.
