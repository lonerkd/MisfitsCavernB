# 2026-12-25: a link pasted onto the Library is kept once (BACKLOG 3.87)

- `lib/intake/keep.ts` `keepOnce(projectId, userId, raw, add, worthKeeping?)`: check the person's intake keys, run the add only for an unseen one, note the key after. The phone outbox (#1590) now uses it, so there is one rule.
- `LibraryTab`'s paste handler wraps `captureLink` in it: a repeat toasts "Already kept" and adds nothing; a pasted Pinterest board still waits for its pins and notes no key until they are added.
- Not wired: pasting into the editor, and typing into Add link / Add note (those forms still add every time); no screen lists or removes kept items.

Verified: vitest `lib/intake`, `lib/supabase/intake`, `lib/pocket` (all pass); `e2e/library-paste-once.spec.ts` on the local stack and a production build: first paste kept (1 `media`, 1 `intake_items`), second says "Already kept", counts unchanged. Not run: the spec against the unfixed build (it would see a second `media` row). Not looked at: a real clipboard paste on a desktop browser.
