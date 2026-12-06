# 2026-12-06 — finishing path: colour, titles, and reading a master

**What.** The finishing path's colour-grade and titles steps had no tool, and a master file was checked only for size, orientation and length. Now:
- **Colour** and **Titles and credits** are tools in Post (`POST_VIEWS`), stored as `project_items` kinds `look` and `credit` (no migration). The steps' *Go* opens them. Titles offers the crew list as credits and copies the roll as text.
- **Check codec, frame rate and loudness** on a step's attached video or sound: `lib/media/probe.ts` reads an MP4 / MOV header with Range requests (a few KB of a multi-GB file); `lib/media/loudness.ts` is BS.1770-4 integrated loudness and sample peak, run only up to 300 MB; `lib/os/master-spec.ts` says what is off. It reports; it never blocks a step.

**Decided.** Loudness target -24 ± 2 LKFS, peak under -1 dBFS, 48 kHz for a master; the notes say these are the usual numbers, not every platform's.

**Verified.** typecheck, lint, `npm run test`, build. **Not verified:** a look at the new tools in a browser and a probe of a real master (no local stack in the cloud container); check on the staging preview.

**Left.** MXF / MKV; frame rate vs the project's; the Guide's steps reading looks and credits; credits from cast.
