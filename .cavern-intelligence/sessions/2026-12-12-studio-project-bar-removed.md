# Studio project bar removed — 2026-12-12

Owner (annotated photo, red circle = remove): "Can we finally get rid of
this, we don't need it… and it takes up so much screen real estate" — the
project dropdown bar above the Studio tabs (58px row, in split panes too).
Project switching lives in the island/Map (split pill has the switcher,
#1104; Caps+P everywhere). Header bar + projectPicker CSS deleted, tab
strip sticks alone, workspace reclaimed. Sibling check: the only
projectPicker/mc-open-projects surface was Studio; island listener stays
for Caps+P. Test pins the bar gone.
Verified: studio-header test, typecheck, lint, build (PR Verified line).
Not verified: owner feel-check in split + phone.
