# 2026-12-25: design Wave 4, Settings (BACKLOG 3.73)

Settings, the calendar feed and account deletion are on the shared primitives, sentence case, styles in `settings.module.css`. Save messages now go through the shared toast instead of a line in the page header.

**Left in Wave 4:** the Lounge's identity; the keymap editor, sign-in methods and Google panels kept their own look.

**Verified:** see the PR's Verified line.

2026-12-26 (Lane D, landing it): `main` brought in; `components/settings/DeleteAccount.test.tsx` added (the sentence-case buttons, the username lock, the hand-over list), and `e2e/account-deletion.spec.ts` checks Cancel beside the delete, because the gate counted the earlier locator renames as no test.
