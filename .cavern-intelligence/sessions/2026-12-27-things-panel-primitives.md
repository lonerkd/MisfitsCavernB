# 2026-12-27: Things panel on the shared controls (3.73)

`components/studio/tabs/ThingsPanel.tsx`: the add-a-thing and add-a-kind rows, the field declaration row (name, type, options), the remove-field cross, the reload and "Add as" buttons now use `Button`, `Input` and `Select` from `components/ui`. The private `box` style object (literal translucent colours) is gone. New spec `e2e/things-panel.spec.ts` adds a track, a kind of the owner's own and a field for it against the local stack (all three reached the database); screenshot of the field row looked at.

Not changed: other studio tabs' raw controls (claimed by other lanes).
