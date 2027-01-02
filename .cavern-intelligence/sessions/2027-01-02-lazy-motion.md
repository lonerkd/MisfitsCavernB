# framer-motion moved out of the first load (3.76, fix 1 of the bundle findings)

Every animated element is now an `m.*` component and `components/ui/MotionPreference.tsx` wraps the app in one `LazyMotion` (`strict`, features `domMax`, loaded with a dynamic import after first paint). The animation features (layout, drag, gestures, the rest of `domMax`) are no longer in any page's first load; they arrive as their own chunk. 45 files changed by import and tag only (`motion` to `m`); `AnimatePresence`, `MotionConfig`, `useScroll`, `useTransform`, `useSpring` and `useReducedMotion` are unchanged. `strict` makes a stray `motion.*` fail in development, so the saving cannot quietly come back.

**Measured** (same build, `npm run budget`, gz first load): /studio 513.2 to 494.2 kB, /projects/[id] 600.5 to 581.4 kB, /editor 673 to 630.4 kB (the editor figure also includes other merged work since a66d6e3c; only the other two are a clean before and after). Reproduce with `BUNDLE_STATS=1 npm run build` and `node scripts/bundle-attribution.mjs`.

**Looked at:** the landing page and /auth on a production build at 1280 and 390 px (hero and text complete, no console errors, sections below the fold fade in as you scroll: zero-opacity text nodes 10 before scrolling, 1 after). 528 component tests pass for the touched folders. Not verified: a signed-in Studio and editor with the Segmented controls and modals in a browser, and a slow phone (the features chunk arrives after first paint, so an element may start its entrance a moment late on a slow connection).

**Next:** lib/guides and lib/os on /projects/[id], else the lib/scriptos split in Studio (the intake lane is in `lib/scriptos` profile and parser files; agree first).
