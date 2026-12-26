# Design tokens — the Cavern

> Direction, rulings and the build queue: [CANON.md](CANON.md). This file is the reference for how its system works.

The language is in [design-language.md](design-language.md); this is the token
reference, and it describes the system as it is. Source of truth:
`app/globals.css` (`:root` plus one `[data-theme]` block per theme). Tailwind
carries no colours or scales of its own; a utility that needs a colour names a
token (`text-[var(--fg-dim)]`), never a palette class.

**Enforcement.** Lint (`eslint.config.mjs`) rejects literal colours in style
props — including `border*`, `boxShadow`, `outline` and template literals —
sub-11px type in numeric and string form, and off-scale radii. The design
census (`scripts/design-census.mjs`, committed counts in
[design-census.json](design-census.json)) counts what lint cannot see —
literal colours in CSS modules and `lib/`, off-scale spacing, raw
`<button>`/`<input>`/`<select>` outside `components/ui`, shadow recipes, icon
sizes, tint alphas, design suppressions — and its test fails when a count
grows. What no count can see (how it feels, how it reads) is
[design-language.md](design-language.md) "How we look at it". Refresh it with `npm run design:census` after a shrink; the ceiling
only moves down.

## Density (the rule the suite already lives by, stated)

- **Base text is 13–14px** (`--text-sm`/`--text-base`); dense tool surfaces
  (Studio, editor chrome, tables) run 12–13px. **11px is the floor and is for
  labels only** — field labels, meta, timestamps, counts — never body copy,
  never a sentence a person must read to act. There is no fine-print
  exception: sub-11px type is a lint error in every form, on a desk as well
  as a phone (design-language.md rule 7). `--mc-min-font` is the floor as a
  token (11px, unconditional).
- **Control heights: 32 / 40 / 44.** 32 is a compact desk control (toolbars,
  table rows), 40 is the standard control, 44 is the phone touch target
  (enforced on coarse pointers in `globals.css`). A control is one of these,
  not a height invented per surface.
- **Gaps** come from the spacing scale below: 6–8px inside a control group,
  12–16px between groups, 24px+ between sections. Phone bars stay slim;
  clearance comes from the safe-area inset, never from growing a bar.
- **Weights:** titles 800 (900 for the sky/hero), labels and buttons 600,
  body 400–500. A 700 title is the old semibold-everything habit; new titles
  are 800, tight (`letter-spacing: -0.02em`), sentence case.

## Colour

Colours come from tokens, never literals: a literal reads on one theme only.
Tints are `rgba(var(--<name>-rgb), α)` — every colour that gets tinted
publishes an `-rgb` triple per theme, so a tint follows the theme.

Default-theme (Cavern) values, quoted so drift is a test failure
(`lib/themes/tokensDoc.test.ts`):

| Token | Value |
|---|---|
| `--bg` | `#040710` |
| `--bg-2` | `#050a14` |
| `--bg-3` | `#070d18` |
| `--bg-4` | `#0a131e` |
| `--fg` | `#e9ebef` |
| `--fg-muted` | `#e9ebef` | 0.74 |
| `--fg-dim` | `#e9ebef` | 0.58 |
| `--fg-ghost` | `#e9ebef` | 0.12 |
| `--accent` | `#e8431a` |
| `--secondary` | `#336467` |
| `--border` | `#e9ebef` | 0.08 |
| `--border-2` | `#e9ebef` | 0.14 |

| Token | Role |
|---|---|
| `--bg` … `--bg-4` | Page background through active surface (deep ink-blue in Cavern) |
| `--surface`, `--surface-2` | Translucent panels; `--surface-solid` is the opaque dialog surface over a scrim |
| `--glass` | Frosted panel fill (pair with `backdrop-filter: var(--frost, none)`) |
| `--fg`, `--fg-muted`, `--fg-dim`, `--fg-ghost`, `--fg-strong` | Text, cool neutral. `--fg-dim` is ≥4.5:1 on every surface in every theme (tested); never go lower for text. Cream is paper, not text (`--paper`/`--on-paper`) |
| `--accent`, `--accent-rgb`, `--accent-dim`, `--accent-glow`, `--accent-hover`, `--on-accent` | The accent (sinopia in Cavern). Red means "past a limit" (`--limit`); a merely-primary button is ink or paper, not red. Violet is semantic only, never a primary action colour |
| `--secondary`, `--secondary-rgb` | Caribbean; 3.0:1 on `--bg` in Cavern — fills and borders only, never text |
| `--ok` / `--warn` / `--info` / `--danger` / `--violet` (+ `-rgb` each, `--err` = `--danger`) | Status. Bright on dark themes, deepened on light ones |
| `--studio-color`, `--lounge-color`, `--jobs-color`, `--jobs-text` | Module accents, used sparingly as glows |
| `--paper`, `--on-paper`, `--paper-faint`, `--paper-rule`, `--strip-*` | Production paper: forms, call sheets, stripboard strips |
| `--media-bg`, `--media-fg`, `--media-fg-dim` | Words and tiles over video/stills: dark/light in every theme |
| `--scrim-flat`, `--scrim-flat-strong`, `--scrim-rgb` | Modal veils: flat black at 0.8 / 0.85, theme-independent. A veil is one of these, never `rgba(0,0,0,α)` written out |
| `--sunken` | Recessed wells |

### Borders and tints: four alphas

The alpha scale replaces hand-mixed alphas (39 distinct values at the Dec 10
2026 census). All four derive from `--ink-rgb`, so they follow the theme:

| Token | Alpha | Use |
|---|---|---|
| `--hairline` | 0.06 | Separates rows |
| `--line` | 0.10 | Frames a card |
| `--line-strong` | 0.16 | Frames a control, or the selected thing |
| `--fill` / `--fill-strong` | 0.06 / 0.10 | A wash behind content |

`--border` (0.08) and `--border-2` (0.14) remain as the theme-tuned frame
colours (Neon/Rainbow tint theirs with the accent on purpose);
`--border-accent` frames an accent thing. New work picks from the scale.

## Type

One interface face: Hanken Grotesk (`--ui`; `--mono`, `--sans`, `--display`,
`--serif` are the role names the suite already uses and resolve to it —
Terminal maps them to `--code`). Courier Prime (`--script`) is for screenplay
surfaces only; DM Mono (`--code`) for code; Cormorant (`--read`) for long
reading. Labels are sentence case; `--caps`/`--caps-track` switch tracked
capitals on (Terminal does).

| Scale | Steps |
|---|---|
| Text | `--text-2xs` 11 (floor) · `xs` 12 · `sm` 13 · `base` 14 · `md` 16 · `lg` 20 |
| Display | `--display-4` clamp(24, 3vw, 28) · `--display-3` clamp(28, 4vw, 36) · `--display-2` clamp(36, 5.5vw, 48) · `--display-1` clamp(44, 7vw, 64) |

A title is a display step at weight 800. Rem font sizes are the old soup;
the census counts the distinct ones left.

## Scales

- **Space:** the 2px grid the suite actually uses, admitted as the scale:
  `--s-1`…`--s-12` = 2·4·6·8·10·12·16·20·24·32·40·48. New spacing is one of
  these; the census counts off-scale declarations and they only shrink.
- **Radii:** `--r-xs` 4 · `--r-sm` 8 · `--r-md` 14 · `--r-lg` 20 ·
  `--r-full` 9999. Others fail lint.
- **Containers:** `--w-form` 480 · `--w-reading` 720 · `--w-content` 1160.
- **Elevation:** `--shadow-1` rests on the page · `--shadow-2` popover/menu ·
  `--shadow-3` modal · `--shadow-4` full-screen takeover · `--shadow-glow`
  the accent glow. A shadow is one of these, not a fresh recipe.
- **Motion:** durations `--dur-fast` 120ms · `--dur-med` 160ms (the
  primitives' hover/state speed) · `--dur` 200ms · `--dur-slow` 300ms ·
  `--dur-slower` 500ms; easings `--ease-expo` cubic-bezier(0.16, 1, 0.3, 1),
  `--ease-spring` cubic-bezier(0.34, 1.56, 0.64, 1) and `--ease-disc`
  (the disc dial's detent). A transition names a duration token and an
  easing token; a bare `0.2s` on the browser's default ease is how three
  motion feels happened. Framer code names the same vocabulary from
  `lib/ui/motion.ts` (`DUR`, `EASE_EXPO`, `SPRING`, capped `staggerDelay`,
  `fadeUp`/`popIn`) — exits faster than enters, stagger capped at twelve.
  Hover lifts are fine-pointer only (`@media (hover: hover)`), every hover
  has a press (`:active` scale) and `:focus-visible` parity; reduced motion
  zeroes delay as well as duration. The census ratchets bare durations.
- **Blur:** the ladder `--blur-sm` 8px · `--blur-md` 16px · `--blur-lg`
  24px · `--blur-island` 28px (each with its saturate). `--frost` is the
  md recipe for theme-optional glass; a surface that must read as glass in
  every theme names a ladder step directly. Never animate the radius —
  crossfade opacity over a pre-blurred layer. The census ratchets
  hard-coded blur radii.
- **House defaults** (owner, Dec 12 2026): cursor 0.80x (range 0.50–1.40),
  trail 25%, film grain 20% at 0.55x. Defaults reach fresh devices only;
  Settings › Appearance › House defaults resets a stored device in one tap
  — stored choices are never silently overwritten.
- **Icons** (lucide, the only library): `--icon-xs` 12 (in 11–12px labels) ·
  `--icon-sm` 14 (13–14px text and buttons) · `--icon-md` 16 (standalone
  control glyph) · `--icon-lg` 20 (header/empty-state glyph) ·
  `--icon-display` 28. One stroke: `--icon-stroke` 2 (the island's 1.5 is
  its local voice). `size={n}` in code is one of 12/14/16/20/28; the census
  counts the rest.
- **Layers:** island 9999 / phone tab bar 10000 < `--z-modal` 99990 (every
  full-screen dialog) < toast 99997 < confirm 99998 < cursor 99999 < command
  palette / diff 100000. A dialog uses `zIndex: 'var(--z-modal)'`, never its
  own number: anything lower hides under the island.
- **Frost:** frosted transparency is a keeper. A frosted surface is
  `background: var(--glass)` (or `--surface`) with
  `backdrop-filter: var(--frost, none)`; ambient washes are oversized past
  the page edges so scrolling never hits a seam.

- **Geometry (Apple scale, Run C):** read, never assumed. Insets are tokens —
  `--mc-safe-top/bottom/left/right` (`env(safe-area-inset-*)`, 0 on a desk);
  Dynamic Island, notch and home-indicator generations differ only in these.
  Chrome is one scale: `--mc-dock-gap` 14 (air under the island, equal to
  `GAP_BELOW` in `lib/island/scale.ts`), `--mc-pill-gap` 10,
  `--mc-chrome-room` 76 (page foot reserve portrait) /
  `--mc-chrome-room-landscape` 64, `--mc-touch` 44. Clearance is inset +
  token, never a taller bar; bars stay slim and frosted. Viewport height is
  `dvh`, never `vh`; keyboard geometry is `--kb`/`--vvh`/`data-typing` from
  `visualViewport` (PhoneKeyboard), and floating surfaces anchor per state
  (rest / keyboard / rotation / split). Census + ratchet:
  `scripts/apple-scale-census.mjs`, `lib/os/apple-scale.test.ts`.

## Components

There are no global component classes to build from — the old `.btn-primary`
/ `.card` / `.input-field` / `.glass*` table described a system with zero
uses and contradicted the language (uppercase 10px accent buttons), so the
classes and this table were deleted in Wave 1a. The one global class still
in use is `.link-btn`. Primitives live in `components/ui/`; whole-card
buttons (the card is the button, "Open" is only the cue), disc switches for
every on/off, tool-header-first, and the island caps deck are the standing
doctrine — see design-language.md and the wave plan. Until Wave 2 rebuilds
the primitives in the suite's own regime, a hand-rolled control still uses
the tokens and scales above, and the census counts it.

### Loading (3.68; `components/ui/Loading.tsx`, `components/ui/Skeleton.tsx`)

One language, five roles; pick by what is known about the wait, never one
loader everywhere:

| Role | Use | Primitive |
|---|---|---|
| Brand wait | a route or a whole surface | `PixelLoader` orbit in `app/**/loading.tsx`; a page that waits after hydration returns its own route loader (Profile, Lounge), never a blank void |
| Skeleton | the content's shape is known | `<Skeleton height width radius>` (radius tokens xs · sm · md · lg · full); `<SkeletonList label rows height>` for a list; a lone skeleton for a whole surface takes `label` |
| Panel wait | a tool or tab chunk, shape unknown | `<PanelLoading label>` |
| Inline | beside the action | `<InlineSpinner>`, `Button isLoading` |
| Determinate | a real count | `<ProgressBar value max label tone>` (tones accent · phase · ok · violet · danger; `meter` for capacity; `decorative` when the count is already in words) |

`<LoadingText>` is the floor in a dense line (a count, a small modal
section), never a page's or panel's sole content. Anti-flash: every
placeholder fades in after 150 ms (`.skeleton-wait`, `.panelLoading`,
`.loadingText`), so a fast answer never flashes one; and where the
surface itself picks placeholder or content, `useLoadingHold(loading)`
(`components/ui/useLoadingHold.ts`) keeps a placeholder that did show on
screen for at least 400 ms, so a wait that ends just after it appeared
doesn't flicker (a `next/dynamic` loader can't hold). The census counts
`Loading…` literals, ad-hoc spinners and hand-rolled `.skeleton` blocks;
all three are zero and can only stay there.

### Lit pages: light that runs past the edges (owner's standing rule, 3.58 D3)

A page with an ambient glow (the portfolio first; home and the landing next)
never paints that glow inside a box that ends, because a box that ends is a
seam the moment the page scrolls, bounces or its address bar resizes. Use
`components/ui/AmbientLight.tsx`: a fixed layer 30% of the screen past every
edge, with `closest-side` radial glows that finish fading well inside it. The
page paints **no background of its own**: the dark (or the paper) is the
root's (`body` in `globals.css`), so the canvas past the page is the same
colour. The page's content sits above the light (`position: relative;
z-index: 1`), and a full-screen dialog stays outside that wrapper so its
`--z-modal` is not trapped under the dock.

## Themes

Settings › Appearance (`components/ui/ThemePicker.tsx`) picks the look of the
whole suite. Presets live in `lib/themes/themes.ts` (`THEMES`) and as CSS token
blocks on `[data-theme="<id>"]` in `app/globals.css`:

| Theme | Mode | Look |
|---|---|---|
| `misfit` (Misfit) — **the default on a dark device** | dark | ink-blue night, pale-gold text, rust accent (`#f34013`, lifted so it passes AA) |
| `paper` (Paper) | light | warm off-white, ink text, rust accent |
| `default` (Cavern) | dark | near-black, cool white text, ember accent — the brand's night look |
| `vampire` (Vampire) | dark | black, blood red accent |
| `rainbow` (Rainbow) | dark | clear glass over a slow colour flow; accent and outlines cycle the spectrum (`--mc-hue`) |
| `blueprint` (Blueprint) | dark | drafting blue, sky accent, grid |
| `terminal` (Terminal) | dark | green phosphor, mono type |
| `editorial` (Editorial) | light | white, black type, red accent, serif display |
| `mono` | dark | black and white |
| `glass` | dark | frosted gradients, periwinkle accent |
| `neon` | dark | violet night, magenta accent |
| `slate` | dark | cool slate, soft blue accent |
| `lagoon` | light | pale teal, teal accent |
| `forest` | dark | deep green, sage accent |

What a person sees until they choose **follows their device** (owner, 2026-11-18): Paper on a light one, Misfit on a dark one, changing as the device does (`DEFAULT_CHOICE` is `system` in `lib/themes/themes.ts`; the early script in `app/layout.tsx` resolves it before paint). History: Paper on 2026-11-03, Misfit alone on 2026-11-05 (commit `3d90e1b4`), the device from 2026-11-18. Misfit is the brand look and the dark half (`DEFAULT_THEME_ID`, first in the picker, the rest in the order below). Someone who chose a theme keeps it; the old id `inkrust` reads as `misfit`. Plus **System**, the same as the default and the card that returns to it (Paper when the device is light, Misfit when dark; before 2026-11-18 its dark half was Cavern), and
**Custom** (a background + an accent; `customTokens()` derives readable text,
lines and status colours from the background's luminance).

- **Frosted mode** (owner, 2026-11-09; BACKLOG 3.48): a switch above the presets in Settings › Appearance, over *any* theme. `data-frosted` on `<html>` (set before first paint by the early script, saved as `theme.frosted` in `ui_prefs`). The CSS layer at the end of `app/globals.css` makes `--surface`, `--surface-2` and `--glass` translucent mixes of the theme's own `--bg-2` / `--bg-3`, lit a little by its text colour (`color-mix`; glass, not a darker box), brightens the hairlines (`--border`, `--border-2`), sets `--frost` (`blur(18px) saturate(1.45)`), and paints washes of the theme's accent and secondary colours behind the page so the blur has something to show. Most pages are a full-height wrapper painted with `--bg` inline, which would hide the wash, so under the mode a wrapper with both `min-height: 100vh` and `background: var(--bg)` in its inline style is made transparent (an attribute selector; a page that paints its full-height wrapper from a CSS class instead needs its own rule). A surface opts in with `backdrop-filter: var(--frost, none)` (built: the Studio's `.panel`, the phase panel, `ToolHeader`, the island and every module rule that paints with `--glass` / `--surface`; the Studio scope's `--panel` is set under `:global([data-frosted])`), or, for a surface painted inline, is reached by an attribute rule in `globals.css` (`style*="background: var(--glass)"` and `var(--surface)`, and a rounded box filled with the solid `--bg-2` / `--bg-3`; the last only where the blur can carry it). `prefers-reduced-transparency` and a browser without backdrop-filter fall back to the opaque surfaces. A test measures text (fg 7:1, dim 4.5:1) on every translucent surface over the page in every theme.
- If the account's preferences cannot be read, Settings › Appearance changes the
  device only and says so; it never saves a device's guess over the account.
- The choice is saved to the account (`profiles.ui_prefs.theme`, validated by
  `set_my_ui_prefs`) and copied to the device (`localStorage.mc_theme`, plus
  `mc_theme_vars` for Custom). An inline script in `<head>` paints the device
  copy before first paint; `ThemeInitializer` then applies the account's.
- Public pages (`/p`, `/s`, `/shared`) set `data-theme="default"` (Cavern) on their
  root — a shared page always looks the way its maker designed it, whatever the
  suite's default is. The PWA's `theme_color` / `background_color` follow the default (Misfit's night, `#040710`).
- **Check a theme with `npm run theme:scan`** (`THEME=<id>`, `PHONE=1`): it walks the screens as the demo account and lists text under 3:1 against what is really behind it. `-- --states` also opens what a route scan cannot see (the job modal, notifications, search, the island or the phone's menu sheet) and measures it settled; add a state to `STATES` in `scripts/theme-scan.mjs` when a new click-opened surface ships. A brand or role colour used as *text* goes through `readable()` (`lib/util/color.ts`) or the `--ok` / `--info` / `--warn` / `--danger` tokens, never a bare hex; words on a video frame or poster use `--media-fg` / `--media-fg-dim` (set once in `:root`: light in every theme, since the frame is dark in every theme).
- **Never hard-code** white/black/cream in UI. Use the tokens every theme sets:
  `--fg`, `--fg-strong`, `--fg-muted`, `--fg-dim`; `rgba(var(--fg-rgb), a)`
  for text-coloured tints; `rgba(var(--ink-rgb), a)` for hairlines and
  overlays; `--surface`/`--surface-2`/`--glass` for panels; `--sunken` for
  recessed wells; `--bg-2…4` for solid fills; `--on-accent` for text on an
  accent fill; `--ok`/`--warn`/`--info`/`--danger`/`--violet` for status.
- Colours from data (project accents, crafts, scene types) go through
  `readable()` for text — it returns a `light-dark()` pair, darkened for the
  light themes and lightened for the dark ones. Keep the raw hex for tints
  (`${hex}22`).
- `lib/themes/themes.test.ts` checks every preset's block: tokens present, text ≥ 7:1
  on the background, accent ≥ 3:1, `--on-accent` ≥ 4.5:1 on the accent.
  `e2e/themes.spec.ts` checks it applies, persists, follows the account, and
  passes axe colour-contrast in the default theme (`accessibility.spec.ts` checks every page in Misfit: the e2e runner is pinned to a dark device, since a headless browser reports a light one and the suite would otherwise follow it into Paper).


## Accessibility (WCAG 2.2 AA — enforced in CI)

`e2e/accessibility.spec.ts` runs axe-core (WCAG 2.0/2.1/2.2 A + AA) on every
route — signed out, signed in, admin, mobile — against a local stack in the CI
`database` job. Any violation fails the build.

- **Text colour**: never below 4.5:1. Use `--fg`, `--fg-muted` (0.72) or
  `--fg-dim` (0.58) — never `opacity` on text, never `rgba(…, 0.3)` text.
  Accents used as text go through `readable()` (`lib/util/color.ts`, theme-aware);
  labels on a filled accent use `var(--on-accent)` or `textOn(hex)`.
- **Accent** is `#e8431a` (5:1 as text and behind dark text). Studio indigo:
  `--studio-color` for fills/glows; module colours used as text go through `readable()`.
- **Names**: every icon-only button/link gets `aria-label`; every input/select
  a label (`Input` wires `<label htmlFor>`, errors via `aria-describedby`).
- **Structure**: the root layout owns the single `<main id="main-content">`
  and the skip link — pages use `<div>`, never `<main>`. Each page has one
  `<h1>` (visually hidden with `.sr-only` when the design has no title).
- **Targets**: interactive controls ≥ 24×24px.
- Focus is always visible (`:focus-visible` ring in `globals.css`).

## Page widths

Three `@media` widths: **760** (phone), **960** (tablet: two columns fold to one) and **1100** (desk). They are constants in `lib/os/breakpoints.ts`
(CSS cannot read a variable inside `@media`). `lib/os/breakpoints.test.ts` fails on any new width outside the set; the older widths are a baseline in
that test that may only shrink. Owner-approved 2026-12-25; the move is gradual (BACKLOG 3.58 S3).
