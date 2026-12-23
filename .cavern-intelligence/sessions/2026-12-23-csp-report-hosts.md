# 2026-12-23: the report-only script policy names more of what the browser calls (BACKLOG 3.81)

Added from the code, not from traffic: Spotify's playback SDK (script, frame and its connections), the weather view's Open-Meteo call and the leaked-password check. The policy still only reports; enforcing waits for kept reports.

**Verified:** `vitest run lib/security`; the new case failed before the change. No screen changed, and no browser run checked the reports.
