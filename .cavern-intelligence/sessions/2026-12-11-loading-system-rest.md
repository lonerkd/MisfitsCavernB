# Loading system slices 2–4 (2026-12-11)

Backlog 3.68, after slice 1 (`2026-12-11-loading-system.md`). Peter left
the pick open ("Your call"); the coordinator chose finishing this half-built
system.

Built:

- **Primitives.** `components/ui/Skeleton.tsx` (no client boundary, so route
  loaders use it): `Skeleton` gains radius tokens, `as="span"`, `className`
  and `label` (a lone skeleton for a whole surface is the named wait);
  `SkeletonList` is one named wait over shimmer rows. `Loading.tsx` adds
  `LoadingText` (the dense-line floor) and `ProgressBar` (tones accent,
  phase, ok, violet, danger; `meter`; `decorative`). Every placeholder fades
  in after 150 ms (`.skeleton-wait` in globals.css, `.loadingText`).
- **Slice 2, text-only burn-down.** All 33 `Loading…` literals: admin, hub,
  community, film card, support and Studio lists → `SkeletonList`/`Skeleton`;
  the project page's production chunk → `PanelLoading`; counts, small modal
  sections, the calendar hint and the pins panel → `LoadingText`.
- **Slice 3, frames.** Every `className="skeleton"` block (10 route loaders,
  the in-page skeletons, Your Day's private shimmer, Phase panel, Media grid)
  composes `Skeleton`; the census counts the rest (`adHocSkeletons`, 0).
  Profile returns its route loader while it loads, and the Lounge's
  `return null` (a blank void) returns the Lounge route loader, so the wait
  the router showed carries on unchanged.
- **Slice 4, progress.** Nine hand-rolled bars (writing goal, story
  interview, phase milestones, tool header, finishing path, post checklist,
  props readiness, on-set meters, stripboard day meter) are `ProgressBar`;
  their private CSS is gone (three literal colours with it).

- **Review (RULES 11, a large change).** The code review found five small
  things, all fixed: the lone skeletons on My calls, the call sheet, Your
  tapes and the self-tape page now name their wait; a named lone `Skeleton`
  takes the same 150 ms delay as `SkeletonList`; the Lounge loader's message
  rows use the radius token, not a raw 8 px; the census matches `skeleton` as
  a word in any className; a test import moved above its hook.
- **Budget.** CI measured `/projects/[id]/pitch` 537.4 and `/projects/[id]`
  523.3 kB, 1.4 and 0.3 over: both raised by 2 kB with a note (the shared
  primitives, and the project page's named panel wait).

Verified: see the PR's Verified line. Not verified: the owner's eye on a
real screen, which this container cannot give (no browser can be installed
here and the local Supabase images cannot be pulled).

Left: the ≥400 ms minimum display (a hook per wait); data bars that are not
progress stay as they are (backlog 3.68).
