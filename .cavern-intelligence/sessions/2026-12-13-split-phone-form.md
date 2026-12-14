# Split screen on a phone: one pane at a time (2026-12-13)

Owner, Dec 13 16:03: split is "still not usable on mobile in any capacity".

**Audit (why):** at ≤760 px the split forced `column` — two half-height panes,
each a full page squeezed into ~380 px with its own 36 px pane bar; swap/close
were label-less icons in the top bar (out of thumb reach), the divider was a
10 px touch target, and the split island floated over the bottom pane's
controls with no clearance. Landscape (852×393) fell outside the breakpoint
entirely and got side-by-side at 426 px each. Entry was hidden by design: the
island deck's split button defaulted OFF on compact and the project page's
"Two panes" link was suppressed on phones, leaving keyboard (Caps+\, Ctrl+\)
and ToolMap long-press as the only ways in.

**Built:** the phone form (suite phone shape, `PHONE_QUERY` — portrait narrow
or short touch landscape) is one pane at a time at full width and height.
Both iframes stay mounted (hidden pane `display:none`), so linked switching,
project re-pointing and each pane's state survive a switch untouched. A
frosted thumb bar in flow under the pane (`components/split/PhonePaneBar.tsx`)
carries both panes as whole-card buttons (surface + project, ≥44 pt), Swap
(the surface being read stays on screen) and Close (exits to the pane being
read). The split island sits in flow above the thumb bar on a phone — never
over the pane — keeping Map, project switching and the Linked disc. Linked
attention into the hidden pane dots its card instead of yanking the screen;
an explicit open-beside (tile, Map Shift) brings the new pane forward. The
page ends at `--vvh`, and a pane relays `typing` focus (new split message,
`PaneReporter`) so the top bar and island step aside while the keyboard is
up — the pane keeps every pixel the keyboard leaves. Entry is discoverable:
the deck split button now defaults on everywhere (explicit Settings choice
still wins) and "Two panes" stands on the project page on phones too.
Desktop split is unchanged: same grid, divider, ratio, orientation, top bar.

**Verified:** unit tests for the thumb bar (switch/swap/close/updated dot),
the `typing` message validation, and the deck-button default; new
`e2e/split-phone.spec.ts` (touch entry, full-width pane assertion, island/bar
clearance, ≥44 px targets, linked relay into the hidden pane, swap, close to
single, landscape) for the local-stack run. Typecheck/lint/full tests/build
results are in the PR description.

**Not verified:** the owner's phone feel-check — keyboard rise inside a pane
(script typing), landscape with the Dynamic Island rail, and whether the
updated-dot reads well in use. That is owed on a real device.
