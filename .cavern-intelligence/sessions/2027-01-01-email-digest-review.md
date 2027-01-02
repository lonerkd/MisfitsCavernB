# 2027-01-01 — the email summary, after its review (3.53)

#1984 was rated high risk and merged on green before its review ran; the `code-review` skill then read the merged commit and found four small things, three fixed here (no migration):

- A send that timed out but went through could be sent again by the next ask in the hour: each summary now carries an `Idempotency-Key` of the person and their local date (`lib/email/resend.ts`, `localDate` in `lib/email/digest.ts`), so Resend sends it once.
- A one-word zone name (Japan, EST) was read as UTC by the database and as the real zone by the app, so such a person was never due: `inEmailWindow` now reads zones the database's way (Area/City or UTC), and the persona twin test includes `Japan`.
- A title with a newline made a subject Resend refuses: the subject is one line now.

Left as is: the worker asks for a person whose only unread notifications are of kinds they switched off or from muted projects, so the app answers "nothing new" up to twelve times in their hour (the SQL does not mirror the kind and mute filter). Small and bounded; mirroring it needs a migration.

Tests: `lib/email/digest.test.ts` (the key, the zone, the subject), `tests/integration/notification-email.test.ts` (8 pass, with the one-word zone).
