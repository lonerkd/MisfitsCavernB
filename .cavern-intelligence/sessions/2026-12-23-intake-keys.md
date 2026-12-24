# 2026-12-23: intake slice 1, dedupe keys (BACKLOG 3.87)

`lib/intake/keys.ts`: `intakeKey(raw)` keeps the raw text, compares a trimmed NFC form, and returns `ik1:url:` or `ik1:note:` plus its SHA-256 (null when empty). A single word starting `http:`/`https:` that is not a well-formed URL is a note flagged `malformed_url`. No URL rewriting; no schema, no UI. `lib/os/intake.ts` is unrelated (proposals from a script).

**Verified:** see the PR's Verified line.
