# 2026-12-13 — Caps remainder part 3: bindings follow the account

`ui_prefs.keymap` holds the Caps rebinding ({apps, verbs, island}
name-to-key maps). The deck paints from this device's cache instantly, then
the account's binding wins and refreshes the cache; Settings › Appearance
saves to the account and says plainly when it could only save on the device.

Migration `20261213120000_ui_prefs_keymap.sql` (additive, rides solo):
only the `set_my_ui_prefs` validator changes — a bounded `keymap` branch,
plus the `guidance` branch the client has written since WF-1 that was
missing from the validator (those saves were refused as an unknown
preference). No table/grant/policy change; RPC signature unchanged, so no
types change. Persona test: `tests/integration/keymap-prefs.test.ts`
(owner/crew isolation, shape refusal, guidance).

**Apply by hand after merge: production, then staging, then the drift
check.** Until applied, bindings stay device-local and Settings says so —
nothing breaks, sync simply is not live yet.

Verified: see PR. Not verified: the applied migration on production (by
design, owner's hand), a second-device feel-check.
