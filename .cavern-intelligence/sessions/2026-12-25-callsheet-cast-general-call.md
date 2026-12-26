# Session - 2026-12-25: cast calls start on the general call (BACKLOG 3.53)

Owner rule (2026-12-25): "Fill from the schedule" on a new call sheet now takes the previous day's general call, and each speaking cast member starts on it (`castSeedTargets`, `lib/studio/call-sheet.ts`); a person's own row is edited by hand and changes only theirs. With no previous general call nothing is seeded for cast. No migration. Verified: typecheck, lint, `call-sheet.test.ts`. Not looked at in a browser.
