# 2026-12-21: a per-format pace override (brief Slice 5)

**Default decided (no design pick needed; reopen freely):** the budget tier says how many script pages a day the shoot gets through, worded for scripted live action. `FORMAT_PACE` in `lib/brief/formats.ts` scales it per format; `implications` applies it, so the shoot-days move, the brief's summary and role posts all read the scaled pace. The only entry is **Documentary at 0.7** (interviews and set-ups around people who are not actors run slower); every other format keeps the tier's pace. Adding a format is one line; no migration.

**Left:** the number is a default, not a measurement: the owner may want other formats (or an admin screen) to set it. Unit gaps by role stay unbuilt (no field-to-craft mapping exists).

Verified: `tsc`, `lib/brief` unit tests (92 passed; a micro-budget tier gives 5 pages a day for a Feature and 3.5 for a Documentary). No screen is new.
