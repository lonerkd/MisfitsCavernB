# Session - 2026-12-26: primitive adoption, Wave 2, batch B (BACKLOG 3.73)

Five more files onto `<Button>`: `LockedTool` (Open it now, See this phase's milestones), `UnlockReveal` (Let's build), `KeepOffline` (the pill, now the quiet button with its icon), `FileCheck` (Check codec, frame rate and loudness) and `CreditRequests` (Approve, Decline; the 44 px touch size is kept). Raw controls 727 to 673 with batch A and what main has since shrunk; baseline and design census shrunk. Unused `cx` and `s` imports removed.

**Verified:** typecheck, lint, the progress, projects, studio post and CreditRequests unit tests, a new `LockedTool` test. Verified: no browser look at 390 or 1440 px for these five (each needs a project in a particular state: a locked tool, an unlock, an offline copy, a post file, a credit request). **Left:** the controls with their own skin (chips, ruled time cells, inline links) stay raw on purpose.
