# 2026-12-12 — ScriptOS: the script's colours, and the phone writing bar

Owner, Dec 12 (10:00): the editor's colours "look terrible"; on a phone the bar
that should sit on top of the keyboard "is hidden half the time", only comes back
after dragging the page down, sits "off and weird" when it does, and the primary
tools need sideways scrolling and "don't instantly make sense". Builds on the
3.70 overhaul (S3 chrome, S4 render, remainders 1–4).

## Shipped in this PR
- **Why the bar hid**: it showed only while the keyboard covered 120 px of the
  layout viewport (`keyboard = innerHeight − vv.height − vv.offsetTop`). iOS pans
  the visual viewport to the caret, `offsetTop` grows, and that number reads ~0
  with the keyboard up, so the bar vanished until a drag panned back. Now:
  `PhoneState.shown` (keyboard height against the tallest height seen at rest
  per orientation, pan-proof and correct for webviews that resize the window),
  `keyboardSeen()` used by the editor, the pill bar and `PhoneKeyboard`; the bar
  is focus-led through the same `barAside` machine as the pill bar; after focus
  changes the hook follows the viewport every frame for a second (iOS often
  sends no resize while the keyboard rises).
- **Where it sits**: anchored to the visible viewport's bottom edge
  (`top: offset + height`, `translateY(-100%)`), so it rides the keyboard's top
  edge whether the page is panned or not; the sync line rides inside it in
  portrait; the editor pads its scroll by the bar's measured height.
- **What is on it**: two rows, no sideways scroll. Row 1 says what the caret's
  line is (Scene / Action / Character / Dialogue / Transition, the current one lit)
  and a tap makes the line that element (`setLineType`; an empty line gets the
  element inserted as before; Scene adds `INT.` to a bare place). Row 2: Done,
  Undo, Redo | Tab, Prev, Next | Find, Notes, More, each with its word under the
  icon. Landscape: one short row, icons only, Tools instead of Notes. Line up /
  line down are gone (the caret does that).
- **Colours**: the script's ink comes from each theme (`--script-ink`, `-head`,
  `-cue`, `-aside`, `-note`, line/selection washes in `globals.css`). Action and
  dialogue are the theme's text, not a dim grey; character cues are the theme's
  accent mixed into its strongest ink (one fixed orange before, whatever the
  theme); headings strong with a faint band; parentheticals and transitions
  quieter, parentheticals italic; the current line is an accent wash with an
  edge; the caret is the accent; selection is tinted.
  `lib/themes/script-ink.test.ts` checks cue, heading, ink and aside at 4.5:1 on
  every theme's page.

- **Bundle**: the strip is phone only, so it loads on demand (fetched as soon as
  the page knows it is on a phone); /editor is back under its 598 kB budget.
- **Spec**: `e2e/phone-editor.spec.ts` checks the bar sits on the keyboard's edge,
  stays when iOS has panned the page, lights the caret line's element and turns a
  written line into a scene heading.

## Verification
Typecheck, lint, the full unit suite and a production build locally; results on
the PR's Verified line. Not verified: a real iPhone (the keyboard pan is iOS
only), and the e2e phone specs (a cloud container cannot run the local stack).
