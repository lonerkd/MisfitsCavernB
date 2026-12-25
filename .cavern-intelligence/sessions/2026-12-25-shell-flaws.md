# 2026-12-25: the skip link under a notch, and the breadcrumb on a long name (BACKLOG 3.89, first batch)

The skip link hid with `translateY(-200%)` but sits at `8px + safe-area inset`, so a 59 px inset left it on screen (reproduced at 390
by setting `--mc-safe-top`; every page, not only Share). It now moves up by its own height, its gap and the inset.

`components/ui/Breadcrumb.tsx` is the one breadcrumb: one line, the typed name is cut first. `StudioBreadcrumb` uses it; the
section step is now a plain link. Its `loading` and `error` states have no caller today (the Studio shows the crumbs only once the
project is read). The island's own crumbs are untouched.

**Left:** the Guide cards' em dashes (3.89). **Not verified:** a real iPhone.

**Verified:** see the PR's Verified line.
