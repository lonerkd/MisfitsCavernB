# Keep a project offline — Dec 5, 2026

Wishlist 4.13's "download a whole project for offline", second on the
hardest-first list (Peter, Dec 5). The project page has **Keep offline**:

- **Scripts**: `keepProjectScripts` (`lib/scriptos/storage.ts`) copies every
  script of the project into the editor's IndexedDB store, never over a copy
  holding unsent edits. The editor already opens and writes from that store
  offline, and the offline queue sends the edits later. New: with no signal
  (or a failed read) the editor's script list comes from the copies on the
  device, so all of a kept project's scripts are pickable.
- **The shoot day**: the call sheets, calls, set log, scenes and shots go into
  On set's own last-seen copy, so On set opens on the day with no signal.
- **Pages**: the service worker takes a `mc-keep-pages` message and stores
  the project page, the Studio, On set, the editor and each script's editor
  URL exactly as a visit would (plain 200s only, never /auth or /api), plus
  the build files each page's HTML names and every chunk the webpack runtime
  can load on demand (about 160 files, ~4 MB), so a panel never opened on this
  device (Compare, Branches) still opens offline.
- **Per account**: kept copies carry `kept_by`, and offline lists show only
  this person's copies; the "kept" record is keyed by user and project. Online,
  the editor still reopens only what the server lists now.
- The button says what was kept ("Kept on this device: 2 scripts, 6 pages")
  and how long ago; pressing it again refreshes. A device-level record in
  localStorage, per the rules.
- **Verified**: unit (keep 5, button 3), typecheck, lint, build against the
  local stack, and `e2e/keep-offline.spec.ts` in Chromium: Keep offline, the
  signal drops, a script never opened on this device opens in the editor,
  takes an edit, and the edit reaches the server when the signal is back.
  Looked at: the button on the project page and the editor offline (1280 px).
  Not verified: a real phone in airplane mode.
- **Self-review** (code-review skill) found route chunks cut at `(suite)`,
  lazy chunks never kept, other accounts' copies listed offline, a kept
  editor that could not open with no remembered script, no paging; all
  fixed, and the spec now opens Compare offline.
- **Found, not fixed**: offline, a chunk-load failure makes the chunk healer
  (`lib/errors/chunkReload.ts`) reload the page, and an edit typed in the
  second before it was lost (seen while the lazy chunks were missing).
- **Left** (backlog 4.13): the other Studio views offline, refreshing kept
  pages after a deploy, removing a kept copy, the chunk healer offline.

**After review (Copilot, PR 966):**
- Offline, `getScript` now returns a device copy only to its writer or to an account that read it with its own access (`mayOpenLocal`). `kept_by` became a list of accounts, filled both by keeping the project and by opening the script online. A `?script=` link on a shared device therefore no longer opens another account's copy. This tightens a gap that predates the feature.
- The service worker keeps up to 1,000 pages per request and counts any beyond that as not kept, instead of silently dropping everything after 200.
- **Left as is:** On set's offline snapshot is keyed by project, not by account. That predates this PR (On set saves it on every visit), so a per-account key belongs with On set's own reader and writer (backlog 4.13).
