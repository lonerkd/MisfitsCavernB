# Part D lane 3 — mobile / loading / empty / focus — 2026-12-12

Owner reports Dec 12 (phone Home slabs + false empty, Capture X ring,
second-layer behind the status bar, tab-row cut, field jump on focus,
Lounge keyboard rotate). One pooled PR, systemic fixes at the primitives:

- Typing model (`PhoneKeyboard`, `usePhone`, globals): reveal is the
  smallest move that clears the keyboard (was: centre the field, twice —
  focus + settle, smooth-scrolling against iOS's pan); one anchoring per
  focus against the settled viewport, instant, cancelled on blur/new
  focus, re-armed on rotation. `--kb` publishes the seen keyboard (panned
  = covered reads 0); body no longer double-pads by `--kb`. Rotation
  follows dimensions for a second like focus does (Lounge composer).
- Second layer safe-top: shared Modal/Sheet, BottomSheet, mobile sheet,
  Studio modal, and every inline fixed overlay now pad/max-height by
  `--mc-safe-top` (and sides/bottom/keyboard); Lounge thread panel head
  clears it and its close is a 44px target (panels too).
- Tab fades: `TabStrip` itself carries the edge fade (the second row had
  none); `useEdgeFades` is a callback ref (late-mounting rows get wired)
  and re-measures on scroll/resize/rotate/fonts/content; Studio dedupes
  to it; `EdgeFadeScroller` for ModulePicker; JobsFilter row fades.
- Loading: every `Skeleton` anti-flashes (150ms), and `.skeleton-wait`
  no longer kills the shimmer; lone slabs (hub cavern 296/560, Studio,
  call/cast) are content-shaped compositions (`ProjectHubSkeleton` +
  route `loading.tsx` for `projects/[id]`, `SkeletonList` rows, YourDay
  cards); caps text-only gates (hub, crew, job, public portfolio) are
  `PanelLoading`; census `textOnlyLoading` now catches caps and a new
  `loneSlabs` ratchet holds at 0. Hold adopted on hub brain + Studio.
- False empty: loading is never "No projects yet" — YourDay, Capture,
  taskbar, editor project picker, split island all read
  `useProject().loading`; portfolio showcase waits as skeleton rows.
- Focus: sheets/modals focus the dialog, never the close X
  (`lib/ui/dialogFocus`, `data-autofocus` fields still take it); the ring
  is keyboard-only suite-wide (`html[data-input]` modality in
  PhoneKeyboard + globals), skip link excepted.

Verified: see the PR's Verified line. Not verified: a real iPhone
(keyboard rise/pan/rotate, status-bar clearance, Capture ring) — the
owner's feel-check; e2e mobile spec extended, runs in the scheduled
suite (no local stack here).
