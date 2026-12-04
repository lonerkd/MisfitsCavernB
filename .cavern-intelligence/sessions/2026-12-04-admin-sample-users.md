# 2026-12-04 — Sample accounts, named on the admin user list

The first item of the green-lit admin overhaul, in the owner's words:
"Make it so it shows on the admin user list" (Dec 3, 2026, alongside the
production purge of the demo world).

- Finding: admin_list_users has always returned every profile, sample
  accounts included — but nothing on the row said WHICH were sample, so
  the seeded people were indistinguishable from real members on the one
  screen accounts are managed from.
- Migration 20261204000100: the function returns is_sample alongside
  the existing columns (DROP + CREATE for the return-type change; same
  admin gate, same grants). The fingerprint's body hash was measured on
  staging, where the migration was applied first and verified
  (body=aa2cb189…); production gets it after this lands.
- The users page marks sample rows with a Sample chip beside Suspended.
- Persona test: the admin's list flags a sample member true and real
  members false; a member is still refused the list outright, so
  sample-ness stays admin-only information.
