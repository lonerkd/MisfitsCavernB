# Session - 2026-12-28: permissions redesign, parts 1 and 2 (the foundation)

Migration `20261228020000_perm_foundation.sql`, additive, nothing dropped or deleted, no one's access changes:
`capabilities.live` (the nine new keys wait with `live = false` until their area's rules read them, so no switch is shown that does nothing), `tier_capabilities`, the new keys' craft templates, `internal.member_has_capability` (the one implementation; `has_capability` now asks it for the caller with the same answers, a null crew status still counting as confirmed), `internal.can_write_script` and `internal.require_capability` (both on the definer allowlist, read by nothing yet). `my_capabilities` and the interface's catalogue (`lib/roles/capabilities.ts`) list live keys only.

The tier templates also carry the agent rule every public table has (`20261228020100`), which `agent-scope.test.ts` asks for.

Verified: `tests/integration/perm-foundation.test.ts` (new keys not live and held by nobody, owner holds every live key, outsider none, a lead gains nothing from the tier yet, tier templates read-only to non-admins, the helper not callable) with `capabilities`, `protected-by-capability` and `request-capability` (39 passed) on the local stack after `supabase migration up`; drift fingerprint and types regenerated.

Next (plan §10): area migrations that move each area's rules onto the capabilities and set its keys live; they drop and recreate policies, so each waits for the owner's yes before it is applied.
