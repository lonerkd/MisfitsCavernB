# 2026-12-10 — design upgrade Wave 2: primitives in the suite's own regime

Owner direction (Dec 10): suite-wide design degradation, foundation first. The audit's root cause for
~5% primitive adoption: Button/Input/Textarea lived in the Tailwind minority regime and leaked its
defaults (red-500 danger, rounded-xl, ripple, tracked capitals), so surfaces hand-rolled instead.

**Rebuilt** in `components/ui/primitives.module.css` — a token-driven CSS module, the regime
ToolHeader and `studio.module.css` already style in, chosen over inline styles because hover/focus/
pressed states need real CSS: Button (primary = accent, quiet, ghost, danger from `--danger`;
sentence case; heights 32/40/44; legacy `solid`/`outline` kept as aliases), Input/Textarea (floating
label kept for forms, plain shape without a label for toolbars — the shape most raw sites need),
Select (new; native element, suite chrome), Chip, Card (whole card is the button when it acts),
Modal/Sheet (one frosted chrome over `--scrim-flat` at `--z-modal`, focus trap, phone-keyboard fit;
the Studio's own Modal keeps its callers until they migrate), SegmentedControl (12px sentence case,
was 8.5px tracked capitals). The disc switch is a dial now — lamp rides a track arc from seven
o'clock (off) to a tick at twelve (on) and the row says On/Off in words — because ring-plus-centre-dot
read as an eyeball at row scale; doctrine (every on/off is the disc) unchanged.

**Adoption ratchet:** `scripts/primitive-adoption.mjs` counts raw
`<button>/<input>/<select>/<textarea>` outside `components/ui` per file;
`scripts/primitive-adoption-baseline.json` records **1,619** (button 1,042, input 375, select 133,
textarea 69, in 276 files) after the proof migrations. The test beside it fails on growth, the PR
gate gains `adoption-baseline-shrinks` (check 9b, same shape as the lint baseline), and `--write`
refuses to record a grown baseline. An eslint-suppressions baseline was rejected: the gate's
lint-baseline-shrinks would fail the PR that created it. If Wave 1's design census lands, this count
folds into it.

**Proof migrations:** Lounge channel dialogs (`ChannelModals.tsx`, 10 raw controls → 0: Modal,
SegmentedControl, Card options, Chip toggles), Breakdown (20 → 12: SegmentedControl group-by, Chip
status filters, Button actions, plain Input search), public `/portfolios` (4 → 0: Select, Input,
Button, Chip craft filters; still a plain GET form). **ToolHeaders:** Breakdown, On set and Schedule
now open with their own header carrying live counts, and leave ProductionTab's `TAB_HEADED` so there
is still exactly one header. Permit was already headed (via PaperworkView) and Stripboard is a panel
inside Schedule, so neither needed one. Readiness, Story and World sequence behind the IA
restructure, which is actively moving those surfaces; Readiness keeps the tab's header meanwhile.

Verified: see the PR's Verified line. The look on a real device is the residual check — this session
had no working browser (the VM's Chromium refuses to start under its sandbox policy), so the
primitives were verified by render tests and the build, not by eye; the preview deserves a look
before this is called done aesthetically.

**Rebase onto post-IA/Wave-1a main (2026-12-10, replacement PR for #1088):** main moved under
the branch (#1084 six tabs, #1085, #1089 Wave 1a). Conflicts were Wave 1a's token swaps inside
files Wave 2 rewrote — the primitives' versions stand, and they were already token-clean. The
Wave 1a design census then counted Wave 2's four new shadow declarations, four net icon sizes
and one dead token (`--accent-hover`, orphaned by the Button rewrite); fixed in the primitives
rather than recorded: focus rings are outlines, the primary button hovers on `--accent-hover`
and carries no glow shadow, the modal panel drops its shadow (frosted chrome over scrim), and
`Button` sizes its icons from `--icon-xs` so callers stop declaring sizes. The IA's three new
raw chip/button rows (MediaGrid filters, Library header actions, Story's Library door) migrated
to Chip/Button, so the adoption baseline re-recorded smaller: **1,612** (button 1,035). Census
and suppressions regenerated; both only shrink against main. Peter's visual look at the preview
is still owed before merge.
